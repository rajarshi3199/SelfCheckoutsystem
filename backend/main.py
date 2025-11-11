from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import create_engine, Column, Integer, String, Numeric, DateTime, ForeignKey
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, relationship
from datetime import datetime
from decimal import Decimal
from typing import List, Optional, Dict
import json
import os
from pydantic import BaseModel

# Database configuration
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://checkout_user:checkout_pass@localhost:5432/checkoutdb"
)

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# Database Models
class Product(Base):
    __tablename__ = "products"
    
    id = Column(Integer, primary_key=True, index=True)
    item_code = Column(String(50), unique=True, nullable=False)
    name = Column(String(255), nullable=False)
    base_price = Column(Numeric(10, 2), nullable=False)
    category = Column(String(100), nullable=False)
    tax_category = Column(String(50), nullable=False)  # 'non-taxable', 'standard', 'high'
    tax_rate = Column(Numeric(5, 2), nullable=False)
    stock_quantity = Column(Integer, default=100)

class Transaction(Base):
    __tablename__ = "transactions"
    
    id = Column(Integer, primary_key=True, index=True)
    total_amount = Column(Numeric(10, 2), nullable=False)
    tax_amount = Column(Numeric(10, 2), nullable=False)
    subtotal = Column(Numeric(10, 2), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    items = relationship("TransactionItem", back_populates="transaction", cascade="all, delete-orphan")

class TransactionItem(Base):
    __tablename__ = "transaction_items"
    
    id = Column(Integer, primary_key=True, index=True)
    transaction_id = Column(Integer, ForeignKey("transactions.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Numeric(10, 2), nullable=False)
    tax_amount = Column(Numeric(10, 2), nullable=False)
    line_total = Column(Numeric(10, 2), nullable=False)
    transaction = relationship("Transaction", back_populates="items")
    product = relationship("Product")

# Pydantic Models
class ProductResponse(BaseModel):
    id: int
    item_code: str
    name: str
    base_price: float
    category: str
    tax_category: str
    tax_rate: float
    stock_quantity: int
    
    class Config:
        from_attributes = True

class ScanItemRequest(BaseModel):
    item_code: str
    quantity: int = 1

class BillItem(BaseModel):
    item_code: str
    name: str
    quantity: int
    unit_price: float
    tax_rate: float
    tax_amount: float
    line_total: float

class BillResponse(BaseModel):
    items: List[BillItem]
    subtotal: float
    tax_amount: float
    total_amount: float

class CartItem(BaseModel):
    product_id: int
    quantity: int

class CheckoutRequest(BaseModel):
    items: List[CartItem]

class CheckoutResponse(BaseModel):
    transaction_id: int
    subtotal: float
    tax_amount: float
    total_amount: float
    items: List[dict]

# FastAPI app
app = FastAPI(title="Self Checkout API", version="1.0.0")

# CORS middleware - Allow all localhost origins for development
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://localhost:\d+",  # Allow any localhost port
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["*"],
)

# WebSocket connection manager
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.cart_sessions: Dict[str, List[Dict]] = {}  # session_id -> cart items

    async def connect(self, websocket: WebSocket, session_id: str = "default"):
        await websocket.accept()
        self.active_connections.append(websocket)
        if session_id not in self.cart_sessions:
            self.cart_sessions[session_id] = []

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def send_to_session(self, session_id: str, message: dict):
        # Send to all connections (in a real app, you'd track session_id per connection)
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except:
                pass

    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except:
                pass

    def calculate_bill(self, cart_items: List[Dict], db) -> Dict:
        """Calculate bill totals from cart items"""
        subtotal = Decimal('0.00')
        tax_amount = Decimal('0.00')
        bill_items = []
        
        for cart_item in cart_items:
            product = db.query(Product).filter(Product.item_code == cart_item['item_code']).first()
            if not product:
                continue
            
            quantity = cart_item['quantity']
            unit_price = Decimal(str(product.base_price))
            line_subtotal = unit_price * quantity
            line_tax = line_subtotal * (Decimal(str(product.tax_rate)) / 100)
            line_total = line_subtotal + line_tax
            
            subtotal += line_subtotal
            tax_amount += line_tax
            
            bill_items.append({
                "item_code": product.item_code,
                "name": product.name,
                "quantity": quantity,
                "unit_price": float(unit_price),
                "tax_rate": float(product.tax_rate),
                "tax_amount": float(line_tax),
                "line_total": float(line_total)
            })
        
        return {
            "items": bill_items,
            "subtotal": float(subtotal),
            "tax_amount": float(tax_amount),
            "total_amount": float(subtotal + tax_amount)
        }

manager = ConnectionManager()

# Database dependency
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# API Routes
@app.get("/")
async def root():
    return {"message": "Self Checkout API", "status": "running"}

@app.get("/api/products", response_model=List[ProductResponse])
async def get_products(category: Optional[str] = None):
    db = next(get_db())
    try:
        query = db.query(Product)
        if category:
            query = query.filter(Product.category == category)
        products = query.all()
        return [ProductResponse(
            id=p.id,
            item_code=p.item_code,
            name=p.name,
            base_price=float(p.base_price),
            category=p.category,
            tax_category=p.tax_category,
            tax_rate=float(p.tax_rate),
            stock_quantity=p.stock_quantity
        ) for p in products]
    finally:
        db.close()

@app.get("/api/products/{product_id}", response_model=ProductResponse)
async def get_product(product_id: int):
    db = next(get_db())
    try:
        product = db.query(Product).filter(Product.id == product_id).first()
        if not product:
            raise HTTPException(status_code=404, detail="Product not found")
        return ProductResponse(
            id=product.id,
            item_code=product.item_code,
            name=product.name,
            base_price=float(product.base_price),
            category=product.category,
            tax_category=product.tax_category,
            tax_rate=float(product.tax_rate),
            stock_quantity=product.stock_quantity
        )
    finally:
        db.close()

@app.get("/api/products/item-code/{item_code}", response_model=ProductResponse)
async def get_product_by_item_code(item_code: str):
    """Get product by item_code (for scanning)"""
    db = next(get_db())
    try:
        product = db.query(Product).filter(Product.item_code == item_code).first()
        if not product:
            raise HTTPException(status_code=404, detail=f"Product with item_code '{item_code}' not found")
        return ProductResponse(
            id=product.id,
            item_code=product.item_code,
            name=product.name,
            base_price=float(product.base_price),
            category=product.category,
            tax_category=product.tax_category,
            tax_rate=float(product.tax_rate),
            stock_quantity=product.stock_quantity
        )
    finally:
        db.close()

@app.post("/api/scan", response_model=BillResponse)
async def scan_item(request: ScanItemRequest, session_id: str = "default"):
    """
    Scan an item_code and return updated bill in real-time.
    This endpoint also broadcasts the update via WebSocket.
    """
    db = next(get_db())
    try:
        # Get product by item_code
        product = db.query(Product).filter(Product.item_code == request.item_code).first()
        if not product:
            raise HTTPException(status_code=404, detail=f"Product with item_code '{request.item_code}' not found")
        
        if product.stock_quantity < request.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient stock for {product.name}. Available: {product.stock_quantity}"
            )
        
        # Add to session cart
        if session_id not in manager.cart_sessions:
            manager.cart_sessions[session_id] = []
        cart_items = manager.cart_sessions[session_id]
        
        # Check if item already in cart
        item_found = False
        for item in cart_items:
            if item['item_code'] == request.item_code:
                item['quantity'] += request.quantity
                item_found = True
                break
        
        if not item_found:
            cart_items.append({
                'item_code': request.item_code,
                'quantity': request.quantity
            })
        
        manager.cart_sessions[session_id] = cart_items
        
        # Calculate bill
        bill = manager.calculate_bill(cart_items, db)
        
        # Broadcast update via WebSocket
        await manager.broadcast({
            "type": "bill_updated",
            "session_id": session_id,
            "bill": bill
        })
        
        return BillResponse(**bill)
    except HTTPException:
        db.close()
        raise
    except Exception as e:
        db.close()
        import traceback
        print(f"Error in scan_item: {str(e)}")
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")
    finally:
        db.close()

@app.get("/api/bill", response_model=BillResponse)
async def get_bill(session_id: str = "default"):
    """Get current bill for a session"""
    db = next(get_db())
    try:
        cart_items = manager.cart_sessions.get(session_id, [])
        bill = manager.calculate_bill(cart_items, db)
        return BillResponse(**bill)
    finally:
        db.close()

@app.delete("/api/bill/item/{item_code}")
async def remove_item_from_bill(item_code: str, session_id: str = "default", quantity: int = 1):
    """Remove item from bill"""
    db = next(get_db())
    try:
        cart_items = manager.cart_sessions.get(session_id, [])
        updated_cart = []
        
        for item in cart_items:
            if item['item_code'] == item_code:
                item['quantity'] -= quantity
                if item['quantity'] > 0:
                    updated_cart.append(item)
            else:
                updated_cart.append(item)
        
        manager.cart_sessions[session_id] = updated_cart
        
        # Calculate updated bill
        bill = manager.calculate_bill(updated_cart, db)
        
        # Broadcast update
        await manager.broadcast({
            "type": "bill_updated",
            "session_id": session_id,
            "bill": bill
        })
        
        return BillResponse(**bill)
    finally:
        db.close()

@app.delete("/api/bill/clear")
async def clear_bill(session_id: str = "default"):
    """Clear the bill for a session"""
    manager.cart_sessions[session_id] = []
    
    await manager.broadcast({
        "type": "bill_updated",
        "session_id": session_id,
        "bill": {
            "items": [],
            "subtotal": 0.0,
            "tax_amount": 0.0,
            "total_amount": 0.0
        }
    })
    
    return {"message": "Bill cleared", "session_id": session_id}

@app.post("/api/checkout", response_model=CheckoutResponse)
async def checkout(request: CheckoutRequest):
    """Finalize checkout and create transaction"""
    db = next(get_db())
    try:
        subtotal = Decimal('0.00')
        tax_amount = Decimal('0.00')
        transaction_items = []
        
        # Process each item
        for item in request.items:
            product = db.query(Product).filter(Product.id == item.product_id).first()
            if not product:
                raise HTTPException(status_code=404, detail=f"Product {item.product_id} not found")
            
            if product.stock_quantity < item.quantity:
                raise HTTPException(
                    status_code=400,
                    detail=f"Insufficient stock for {product.name}. Available: {product.stock_quantity}"
                )
            
            # Calculate line totals
            line_subtotal = Decimal(str(product.base_price)) * item.quantity
            line_tax = line_subtotal * (Decimal(str(product.tax_rate)) / 100)
            line_total = line_subtotal + line_tax
            
            subtotal += line_subtotal
            tax_amount += line_tax
            
            transaction_items.append({
                "product_id": product.id,
                "item_code": product.item_code,
                "product_name": product.name,
                "quantity": item.quantity,
                "unit_price": float(product.base_price),
                "tax_amount": float(line_tax),
                "line_total": float(line_total)
            })
        
        total_amount = subtotal + tax_amount
        
        # Create transaction
        transaction = Transaction(
            subtotal=subtotal,
            tax_amount=tax_amount,
            total_amount=total_amount
        )
        db.add(transaction)
        db.flush()
        
        # Create transaction items and update stock
        for item in request.items:
            product = db.query(Product).filter(Product.id == item.product_id).first()
            line_subtotal = Decimal(str(product.base_price)) * item.quantity
            line_tax = line_subtotal * (Decimal(str(product.tax_rate)) / 100)
            
            transaction_item = TransactionItem(
                transaction_id=transaction.id,
                product_id=item.product_id,
                quantity=item.quantity,
                unit_price=product.base_price,
                tax_amount=line_tax,
                line_total=line_subtotal + line_tax
            )
            db.add(transaction_item)
            
            # Update stock
            product.stock_quantity -= item.quantity
        
        db.commit()
        
        # Broadcast transaction via WebSocket
        await manager.broadcast({
            "type": "transaction_completed",
            "transaction_id": transaction.id,
            "total_amount": float(total_amount)
        })
        
        return CheckoutResponse(
            transaction_id=transaction.id,
            subtotal=float(subtotal),
            tax_amount=float(tax_amount),
            total_amount=float(total_amount),
            items=transaction_items
        )
    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        db.close()

@app.get("/api/transactions")
async def get_transactions(limit: int = 10):
    db = next(get_db())
    try:
        transactions = db.query(Transaction).order_by(Transaction.created_at.desc()).limit(limit).all()
        return [{
            "id": t.id,
            "subtotal": float(t.subtotal),
            "tax_amount": float(t.tax_amount),
            "total_amount": float(t.total_amount),
            "created_at": t.created_at.isoformat(),
            "item_count": len(t.items)
        } for t in transactions]
    finally:
        db.close()

# WebSocket endpoint for real-time updates
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        # Get session_id from query params if provided
        session_id = websocket.query_params.get("session_id", "default")
        
        # Send initial bill state
        db = next(get_db())
        try:
            cart_items = manager.cart_sessions.get(session_id, [])
            bill = manager.calculate_bill(cart_items, db)
            await websocket.send_json({
                "type": "bill_updated",
                "session_id": session_id,
                "bill": bill
            })
        finally:
            db.close()
        
        while True:
            # Receive messages from client (e.g., ping/pong for keepalive)
            try:
                data = await websocket.receive_text()
                try:
                    message = json.loads(data)
                    if message.get("type") == "ping":
                        await websocket.send_json({"type": "pong"})
                except json.JSONDecodeError:
                    pass
            except:
                break
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        print(f"WebSocket error: {e}")
        manager.disconnect(websocket)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
