const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');
const session = require('express-session');

const app = express();
const PORT = 3000;

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.json());

app.use(session({
    secret: 'secret123',
    resave: false,
    saveUninitialized: true
}));

const db = new sqlite3.Database('ecommerce.db');

db.serialize(() => {

    db.run(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT,
            password TEXT
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            price INTEGER,
            description TEXT,
            image TEXT
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT,
            product TEXT,
            quantity INTEGER,
            total INTEGER
        )
    `);

    db.get('SELECT COUNT(*) AS count FROM products', (err, row) => {

        if (row.count === 0) {

            const products = [
                ['Laptop', 50000, 'High-performance laptop', '💻'],
                ['Phone', 20000, 'Latest smartphone', '📱'],
                ['Headphones', 3000, 'Wireless headphones', '🎧'],
                ['Watch', 5000, 'Smart watch', '⌚']
            ];

            products.forEach(product => {

                db.run(
                    'INSERT INTO products (name, price, description, image) VALUES (?, ?, ?, ?)',
                    product
                );
            });
        }
    });
});

app.get('/', (req, res) => {

    db.all('SELECT * FROM products', (err, products) => {

        let html = `
        <html>
        <head>
            <title>E-Commerce Store</title>

            <style>

                body {
                    font-family: Arial;
                    background: #f5f5f5;
                    margin: 0;
                }

                header {
                    background: #333;
                    color: white;
                    padding: 15px;
                    text-align: center;
                }

                nav a {
                    color: white;
                    margin: 10px;
                    text-decoration: none;
                }

                .container {
                    display: flex;
                    flex-wrap: wrap;
                    justify-content: center;
                    padding: 20px;
                }

                .card {
                    background: white;
                    width: 250px;
                    margin: 15px;
                    padding: 20px;
                    border-radius: 10px;
                    box-shadow: 0 0 10px rgba(0,0,0,0.2);
                    text-align: center;
                }

                button {
                    background: blue;
                    color: white;
                    border: none;
                    padding: 10px;
                    border-radius: 5px;
                    cursor: pointer;
                }

            </style>

        </head>

        <body>

        <header>
            <h1>Simple E-Commerce Store</h1>

            <nav>
                <a href="/">Home</a>
                <a href="/cart">Cart</a>
                <a href="/orders">Orders</a>
                <a href="/login">Login</a>
                <a href="/register">Register</a>
            </nav>

        </header>

        <div class="container">
        `;

        products.forEach(product => {

            html += `
            <div class="card">

                <h1>${product.image}</h1>
                <h2>${product.name}</h2>
                <h3>₹${product.price}</h3>
                <p>${product.description}</p>

                <a href="/product/${product.id}">
                    <button>View Details</button>
                </a>

                <br><br>

                <form action="/add-to-cart" method="POST">

                    <input type="hidden" name="product" value="${product.name}">
                    <input type="hidden" name="price" value="${product.price}">

                    <button type="submit">Add To Cart</button>

                </form>

            </div>
            `;
        });

        html += `
        </div>
        </body>
        </html>
        `;

        res.send(html);
    });
});

app.get('/product/:id', (req, res) => {

    db.get(
        'SELECT * FROM products WHERE id=?',
        [req.params.id],
        (err, product) => {

            res.send(`
            <html>

            <body style="font-family:Arial;text-align:center;padding:50px;">

                <h1>${product.image}</h1>
                <h1>${product.name}</h1>
                <h2>₹${product.price}</h2>
                <p>${product.description}</p>

                <form action="/add-to-cart" method="POST">

                    <input type="hidden" name="product" value="${product.name}">
                    <input type="hidden" name="price" value="${product.price}">

                    <button>Add To Cart</button>

                </form>

                <br><br>

                <a href="/">Back</a>

            </body>
            </html>
            `);
        }
    );
});

app.post('/add-to-cart', (req, res) => {

    if (!req.session.cart) {
        req.session.cart = [];
    }

    req.session.cart.push({
        product: req.body.product,
        price: req.body.price
    });

    res.redirect('/cart');
});

app.get('/cart', (req, res) => {

    let cart = req.session.cart || [];

    let total = 0;

    let html = `
    <html>

    <body style="font-family:Arial;padding:30px;">

    <h1>Shopping Cart</h1>
    `;

    cart.forEach(item => {

        total += parseInt(item.price);

        html += `
        <div style="background:#f1f1f1;padding:20px;margin:10px;border-radius:10px;">

            <h2>${item.product}</h2> 
            <h3>₹${item.price}</h3>

        </div>
        `;
    });

    html += `
    <h2>Total: ₹${total}</h2>

    <form action="/place-order" method="POST">

        <button>Place Order</button>

    </form>

    <br><br>

    <a href="/">Continue Shopping</a>

    </body>
    </html>
    `;

    res.send(html);
});

app.post('/place-order', (req, res) => {

    let cart = req.session.cart || [];

    if (cart.length === 0) {
        return res.send('Cart is empty');
    }

    const username = req.session.user || 'Guest';

    cart.forEach(item => {

        db.run(
            'INSERT INTO orders (username, product, quantity, total) VALUES (?, ?, ?, ?)',
            [username, item.product, 1, item.price]
        );
    });

    req.session.cart = [];

    res.send(`
    <html>

    <body style="font-family:Arial;text-align:center;padding:50px;">

        <h1>Order Placed Successfully!</h1>

        <a href="/">Go Home</a>

    </body>
    </html>
    `);
});

app.get('/orders', (req, res) => {

    db.all('SELECT * FROM orders', (err, orders) => {

        let html = `
        <html>

        <body style="font-family:Arial;padding:30px;">

        <h1>Orders</h1>
        `;

        orders.forEach(order => {

            html += `
            <div style="background:#f1f1f1;padding:20px;margin:10px;border-radius:10px;">

                <h2>${order.product}</h2>
                <p>User: ${order.username}</p>
                <p>Price: ₹${order.total}</p>

            </div>
            `;
        });

        html += `
        <a href="/">Back</a>

        </body>
        </html>
        `;

        res.send(html);
    });
});

app.get('/register', (req, res) => {

    res.send(`
    <html>

    <body style="font-family:Arial;">

    <div style="width:300px;margin:auto;margin-top:100px;">

        <h1>Register</h1>

        <form action="/register" method="POST">

            <input name="username" placeholder="Username" required>
            <br><br>

            <input type="password" name="password" placeholder="Password" required>
            <br><br>

            <button>Register</button>

        </form>

    </div>

    </body>
    </html>
    `);
});

app.post('/register', (req, res) => {

    db.run(
        'INSERT INTO users (username, password) VALUES (?, ?)',
        [req.body.username, req.body.password],
        () => {
            res.redirect('/login');
        }
    );
});

app.get('/login', (req, res) => {

    res.send(`
    <html>

    <body style="font-family:Arial;">

    <div style="width:300px;margin:auto;margin-top:100px;">

        <h1>Login</h1>

        <form action="/login" method="POST">

            <input name="username" placeholder="Username" required>
            <br><br>

            <input type="password" name="password" placeholder="Password" required>
            <br><br>

            <button>Login</button>

        </form>

    </div>

    </body>
    </html>
    `);
});

app.post('/login', (req, res) => {

    db.get(
        'SELECT * FROM users WHERE username=? AND password=?',
        [req.body.username, req.body.password],
        (err, user) => {

            if (user) {

                req.session.user = user.username;
                res.redirect('/');
            }
            else {

                res.send('Invalid Login');
            }
        }
    );
});

app.listen(PORT, () => {

    console.log(`Server running at http://localhost:${PORT}`);
});