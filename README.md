# Self Checkout System

A full-stack self-checkout system similar to retail stores like Dmart, built with FastAPI (Python) backend, React frontend, and PostgreSQL database. Features real-time bill generation via WebSockets with item code scanning.

## Features

- 🔍 **Item Code Scanning**: Scan item codes to add products to bill in real-time
- 📊 **Real-time Bill Generation**: Automatic bill updates with line items and running totals
- 💰 **Tax Categories**: Three tax categories (non-taxable: 0%, standard: 10%, high: 25%)
- 🔔 **WebSocket Updates**: Real-time bill updates via WebSocket when items are scanned
- 📱 **Retail Store UI**: Beautiful, intuitive interface built with Material-UI
- 🐳 **Docker Support**: Easy setup with Docker Compose
- 🧮 **Automatic Calculations**: Real-time tax and total calculations

## Tech Stack

- **Backend**: Python 3.11, FastAPI, SQLAlchemy, WebSockets
- **Frontend**: React 18, Material-UI, Vite, Axios
- **Database**: PostgreSQL 15 (Docker container)
- **Real-time Communication**: WebSockets between frontend and backend
- **Containerization**: Docker & Docker Compose

## Project Structure

```
self-checkout/
├── backend/
│   ├── main.py              # FastAPI application with WebSocket support
│   ├── requirements.txt     # Python dependencies
│   └── Dockerfile          # Backend container config
├── frontend/
│   ├── src/
│   │   ├── App.jsx         # Main React component with real-time bill display
│   │   ├── main.jsx        # React entry point
│   │   ├── App.css         # Component styles
│   │   └── index.css       # Global styles
│   ├── package.json        # Node dependencies
│   ├── vite.config.js      # Vite configuration
│   └── Dockerfile          # Frontend container config
├── db/
│   └── init.sql           # Database initialization script with 36 products
├── docker-compose.yml     # Docker Compose configuration
└── README.md             # This file
```

## Database Setup

The database is pre-populated with **36 products** across three tax categories:

### Non-Taxable Items (0% tax)
- **Dairy**: Whole Milk, 2% Milk, Skim Milk, Fresh Eggs, Butter, Yogurt
- **Grains**: Long Grain White Rice, Brown Rice, Jasmine Rice
- **Bakery**: White Bread, Whole Wheat Bread, Sourdough Bread

**Item Codes**: ITEM001 - ITEM012

### Standard Taxable Items (10% tax)
- **Snacks**: Potato Chips, Chocolate Chip Cookies, Granola Bars, Pretzels, Mixed Nuts
- **Household**: Paper Towels, Toilet Paper, Laundry Detergent, Dish Soap, Trash Bags
- **Personal Care**: Shampoo, Toothpaste

**Item Codes**: ITEM101 - ITEM112

### Highly Taxable Items (25% tax)
- **Alcohol**: Premium Wine, Craft Beer, Vodka, Whiskey, Champagne
- **Imported**: Italian Pasta, French Cheese, Belgian Chocolate, Japanese Green Tea, Swiss Chocolate, Imported Olive Oil
- **Tobacco**: Premium Cigarettes

**Item Codes**: ITEM201 - ITEM212

## Functional Requirements

### Product Structure
Each product has:
- `item_code`: Unique identifier for scanning (e.g., ITEM001)
- `name`: Product name
- `base_price`: Base price before tax
- `tax_category`: One of 'non-taxable', 'standard', 'high'
- `tax_rate`: Tax rate percentage (0%, 10%, or 25%)

### Real-time Bill Generation
When a user scans or enters an `item_code`:
1. System fetches the product from PostgreSQL
2. Calculates applicable tax and total
3. Sends updates in real-time via WebSocket
4. Displays line items and running totals in React UI
5. Updates bill automatically as items are added/removed

### Tax Calculation
- **Non-taxable**: 0% tax
- **Standard**: 10% tax on base price
- **High**: 25% tax on base price

## Setup Instructions

### Prerequisites

- Docker and Docker Compose installed
- OR Python 3.11+ and Node.js 18+ (for local development)

### Option 1: Full Docker Setup (Recommended)

1. **Start all services**:
   ```bash
   cd self-checkout
   docker-compose up -d
   ```

2. **Wait for services to start** (check with `docker-compose ps`)

3. **Access the application**:
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000
   - API Docs: http://localhost:8000/docs

4. **Stop services**:
   ```bash
   docker-compose down
   ```

5. **Reset database** (if needed):
   ```bash
   docker-compose down -v
   docker-compose up -d
   ```

### Option 2: Database Only in Docker (Development)

1. **Start only the database**:
   ```bash
   cd self-checkout
   docker-compose up -d db
   ```

2. **Wait for database to be ready** (check with `docker-compose ps`)

3. **Set up backend**:
   ```bash
   cd backend
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   pip install -r requirements.txt
   ```

4. **Run backend**:
   ```bash
   uvicorn main:app --reload
   ```
   Backend will be available at http://localhost:8000

5. **Set up frontend** (in a new terminal):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Frontend will be available at http://localhost:3000

### Database Initialization

The database is automatically initialized when the PostgreSQL container starts for the first time. The `init.sql` script:

1. Creates the necessary tables (products, transactions, transaction_items)
2. Inserts 36 pre-configured products with item codes
3. Sets up indexes for optimal performance

**To reinitialize the database**:
```bash
docker-compose down -v  # Removes volumes
docker-compose up -d db  # Starts fresh
```

## API Endpoints

### Products
- `GET /api/products` - Get all products (optional `?category=` filter)
- `GET /api/products/{product_id}` - Get product by ID
- `GET /api/products/item-code/{item_code}` - Get product by item code

### Scanning & Bill Management
- `POST /api/scan` - Scan an item code and update bill in real-time
  ```json
  {
    "item_code": "ITEM001",
    "quantity": 1
  }
  ```
- `GET /api/bill` - Get current bill for a session
- `DELETE /api/bill/item/{item_code}` - Remove item from bill
- `DELETE /api/bill/clear` - Clear the entire bill

### Checkout
- `POST /api/checkout` - Process checkout and create transaction
  ```json
  {
    "items": [
      {"product_id": 1, "quantity": 2},
      {"product_id": 5, "quantity": 1}
    ]
  }
  ```

### Transactions
- `GET /api/transactions?limit=10` - Get recent transactions

### WebSocket
- `WS /ws?session_id={session_id}` - WebSocket connection for real-time bill updates
  - Receives `bill_updated` events when items are scanned
  - Receives `transaction_completed` events when checkout is complete

## Usage

### Scanning Items

1. **Enter Item Code**: Type or scan an item code (e.g., ITEM001) in the input field
2. **Scan**: Press Enter or click the "Scan" button
3. **Real-time Update**: The bill updates automatically via WebSocket
4. **View Bill**: See line items, quantities, taxes, and totals in real-time

### Managing Bill

- **Increase Quantity**: Click the "+" button next to an item
- **Decrease Quantity**: Click the "-" button next to an item
- **Remove Item**: Click the delete icon to remove an item completely
- **Clear Bill**: Click "Clear" to remove all items

### Checkout

1. Review the bill summary (subtotal, tax, total)
2. Click "Complete Checkout" to finalize the transaction
3. Transaction is saved to database and stock is updated
4. Bill is cleared automatically

## WebSocket Events

### Client → Server
- `{"type": "scan", "item_code": "ITEM001", "quantity": 1}` - Scan an item

### Server → Client
- `{"type": "bill_updated", "session_id": "...", "bill": {...}}` - Bill updated
- `{"type": "transaction_completed", "transaction_id": 123, "total_amount": 50.00}` - Checkout complete

## Development

### Backend Development
- The backend uses FastAPI with auto-reload enabled
- API documentation available at `/docs` (Swagger UI)
- Database models use SQLAlchemy ORM
- WebSocket manager handles real-time connections

### Frontend Development
- Built with Vite for fast development
- Uses Material-UI for components
- WebSocket connection for real-time bill updates
- Session-based bill management

### Environment Variables

Backend (optional):
- `DATABASE_URL`: PostgreSQL connection string (defaults to localhost)

Frontend (optional):
- `VITE_API_URL`: Backend API URL (defaults to http://localhost:8000)
- `VITE_WS_URL`: WebSocket URL (defaults to ws://localhost:8000/ws)

## Troubleshooting

### Database Connection Issues
- Ensure PostgreSQL container is running: `docker-compose ps`
- Check database logs: `docker-compose logs db`
- Verify connection string matches docker-compose.yml settings

### Port Conflicts
- If ports 3000, 8000, or 5432 are in use, modify `docker-compose.yml`

### Frontend Can't Connect to Backend
- Ensure backend is running on port 8000
- Check CORS settings in `backend/main.py`
- Verify proxy settings in `frontend/vite.config.js`

### WebSocket Connection Issues
- Check browser console for WebSocket errors
- Verify WebSocket URL is correct
- Ensure backend WebSocket endpoint is accessible

### Item Code Not Found
- Verify item code exists in database
- Check item code format (should be uppercase, e.g., ITEM001)
- Review database initialization script

## Example Item Codes

- **ITEM001**: Whole Milk 1 Gallon (Non-taxable)
- **ITEM101**: Potato Chips Classic (Standard tax - 10%)
- **ITEM201**: Premium Wine Bottle (High tax - 25%)

## License

This project is open source and available for educational purposes.

## Author

Created as a full-stack self-checkout system demonstration.
