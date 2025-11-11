-- Create products table
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    item_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    base_price DECIMAL(10, 2) NOT NULL,
    category VARCHAR(100) NOT NULL,
    tax_category VARCHAR(50) NOT NULL, -- 'non-taxable', 'standard', 'high'
    tax_rate DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    stock_quantity INTEGER DEFAULT 100,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create transactions table
CREATE TABLE IF NOT EXISTS transactions (
    id SERIAL PRIMARY KEY,
    total_amount DECIMAL(10, 2) NOT NULL,
    tax_amount DECIMAL(10, 2) NOT NULL,
    subtotal DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create transaction_items table
CREATE TABLE IF NOT EXISTS transaction_items (
    id SERIAL PRIMARY KEY,
    transaction_id INTEGER REFERENCES transactions(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id),
    quantity INTEGER NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL,
    tax_amount DECIMAL(10, 2) NOT NULL,
    line_total DECIMAL(10, 2) NOT NULL
);

-- Insert Non-Taxable Items (0% tax)
INSERT INTO products (item_code, name, base_price, category, tax_category, tax_rate, stock_quantity) VALUES
('ITEM001', 'Whole Milk 1 Gallon', 3.99, 'Dairy', 'non-taxable', 0.00, 50),
('ITEM002', '2% Milk 1 Gallon', 3.89, 'Dairy', 'non-taxable', 0.00, 50),
('ITEM003', 'Skim Milk 1 Gallon', 3.79, 'Dairy', 'non-taxable', 0.00, 50),
('ITEM004', 'Long Grain White Rice 5lb', 4.99, 'Grains', 'non-taxable', 0.00, 75),
('ITEM005', 'Brown Rice 2lb', 3.49, 'Grains', 'non-taxable', 0.00, 60),
('ITEM006', 'Jasmine Rice 3lb', 5.99, 'Grains', 'non-taxable', 0.00, 40),
('ITEM007', 'White Bread Loaf', 2.49, 'Bakery', 'non-taxable', 0.00, 100),
('ITEM008', 'Whole Wheat Bread', 2.99, 'Bakery', 'non-taxable', 0.00, 80),
('ITEM009', 'Sourdough Bread', 4.49, 'Bakery', 'non-taxable', 0.00, 60),
('ITEM010', 'Fresh Eggs Dozen', 3.29, 'Dairy', 'non-taxable', 0.00, 90),
('ITEM011', 'Butter 1lb', 4.99, 'Dairy', 'non-taxable', 0.00, 70),
('ITEM012', 'Yogurt 32oz', 5.49, 'Dairy', 'non-taxable', 0.00, 65);

-- Insert Standard Taxable Items (10% tax)
INSERT INTO products (item_code, name, base_price, category, tax_category, tax_rate, stock_quantity) VALUES
('ITEM101', 'Potato Chips Classic', 4.99, 'Snacks', 'standard', 10.00, 120),
('ITEM102', 'Chocolate Chip Cookies', 3.99, 'Snacks', 'standard', 10.00, 100),
('ITEM103', 'Granola Bars 6-pack', 5.49, 'Snacks', 'standard', 10.00, 80),
('ITEM104', 'Pretzels 16oz', 3.49, 'Snacks', 'standard', 10.00, 90),
('ITEM105', 'Mixed Nuts 12oz', 8.99, 'Snacks', 'standard', 10.00, 60),
('ITEM106', 'Paper Towels 2-pack', 12.99, 'Household', 'standard', 10.00, 50),
('ITEM107', 'Toilet Paper 12-pack', 15.99, 'Household', 'standard', 10.00, 40),
('ITEM108', 'Laundry Detergent 100oz', 18.99, 'Household', 'standard', 10.00, 35),
('ITEM109', 'Dish Soap 24oz', 4.99, 'Household', 'standard', 10.00, 70),
('ITEM110', 'Trash Bags 45-count', 9.99, 'Household', 'standard', 10.00, 55),
('ITEM111', 'Shampoo 16oz', 7.99, 'Personal Care', 'standard', 10.00, 85),
('ITEM112', 'Toothpaste 6oz', 4.49, 'Personal Care', 'standard', 10.00, 95);

-- Insert Highly Taxable Items (25% tax)
INSERT INTO products (item_code, name, base_price, category, tax_category, tax_rate, stock_quantity) VALUES
('ITEM201', 'Premium Wine Bottle', 24.99, 'Alcohol', 'high', 25.00, 30),
('ITEM202', 'Craft Beer 6-pack', 12.99, 'Alcohol', 'high', 25.00, 45),
('ITEM203', 'Vodka 750ml', 19.99, 'Alcohol', 'high', 25.00, 25),
('ITEM204', 'Whiskey 750ml', 29.99, 'Alcohol', 'high', 25.00, 20),
('ITEM205', 'Champagne Bottle', 39.99, 'Alcohol', 'high', 25.00, 15),
('ITEM206', 'Imported Italian Pasta', 6.99, 'Imported', 'high', 25.00, 40),
('ITEM207', 'French Cheese Selection', 14.99, 'Imported', 'high', 25.00, 25),
('ITEM208', 'Belgian Chocolate Box', 16.99, 'Imported', 'high', 25.00, 30),
('ITEM209', 'Japanese Green Tea 100g', 12.99, 'Imported', 'high', 25.00, 35),
('ITEM210', 'Swiss Chocolate Bar', 4.99, 'Imported', 'high', 25.00, 50),
('ITEM211', 'Premium Cigarettes Pack', 12.99, 'Tobacco', 'high', 25.00, 40),
('ITEM212', 'Imported Olive Oil 500ml', 18.99, 'Imported', 'high', 25.00, 30);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_products_item_code ON products(item_code);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_transaction_items_transaction_id ON transaction_items(transaction_id);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at);


