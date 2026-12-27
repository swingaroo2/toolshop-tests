/*
    Table routing sketch

    invoice items [quantity, unit price]
	- invoice_id: invoices [invoice_number, invoice_date (ORDER BY desc)]
		- user_id: users [email: customer@practicesoftwaretesting.com]
	- product_id: product  [name, price]

    Main finding: Invoice page shows the product's current price, while the unit price shows what customer paid

    Found by changing the price of an item through the admin UI, then checking an invoice containing that product in both the UI and DB and observing the mismatch.
*/

SELECT invoice_items.quantity,
    invoices.invoice_date,
    invoices.invoice_number,
    invoice_items.unit_price,
    products.name,
    products.price
    FROM invoices
    JOIN invoice_items
    ON invoice_items.invoice_id = invoices.id
    JOIN products
    ON invoice_items.product_id = products.id
    JOIN users
    ON invoices.user_id = users.id
    WHERE users.email = 'customer@practicesoftwaretesting.com'
    ORDER BY invoices.invoice_date desc, invoices.invoice_number, products.name desc;