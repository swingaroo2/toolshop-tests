/*
    Grain: one row per category that has sold something. 15 rows expected after a reseed.

    Query A: what each category earned (unit price times quantity, added up).
    Query B: the total of all invoices, from the invoices table alone.
    Query B is a check on Query A: Query A's rows should add up to it.

    Result after a reseed: they matched (50335.74).

    Finding: the Statistics page's Top 10 Best Selling Categories leaves out quantity.
    It adds up unit prices only, so it shows about half of what each category earned
    (Drill: 5143.79 on the page, 10313.83 here). It also ranks Saw above Pliers,
    which is the wrong way around.
    Found by comparing the page with Query A, then removing quantity from Query A,
    which gave the same ten numbers as the page.
*/
SELECT categories.name AS category, SUM(invoice_items.unit_price * invoice_items.quantity) AS total_earned
FROM categories
JOIN products ON categories.id = products.category_id
JOIN invoice_items ON products.id = invoice_items.product_id
GROUP BY categories.id
ORDER BY total_earned desc, categories.id;

SELECT SUM(total) FROM invoices;