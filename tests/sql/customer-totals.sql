/*
    Grain: one row per customer account (role = 'user'). 3 rows expected after a reseed.

    Query A: each customer's invoice count and total spent.
    Query B: the count and total of all invoices, from the invoices table alone.
    Query B is an independent check on Query A: the two should match.

    Result after a reseed: both matched (200 invoices, 50335.74).

    Finding: a guest order adds to Query B but not Query A, because guest
    invoices have no user_id. Customer totals then fall short of total sales.
    Found by placing one guest order and rerunning both queries
    (Query B rose by 1 invoice and 13.41; Query A didn't change).
*/

SELECT users.email,
COUNT(invoices.id) as invoice_count,
COALESCE(SUM(invoices.total),0) as total_spent
FROM users
LEFT JOIN invoices on users.id = invoices.user_id
WHERE users.role = 'user'
GROUP BY users.id
ORDER BY total_spent desc, users.id;

SELECT COUNT(id) as invoice_count,
SUM(total) as total_sales
FROM invoices; 