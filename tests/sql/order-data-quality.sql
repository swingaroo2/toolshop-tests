/*
A set of queries that return only bad rows: 
A. invoices missing a total or invoice number (After reseed: expect empty set)
B. invoices missing a subtotal (After reseed: expect 200 rows, seed script never sets subtotal)
C. invoices with repeated invoice numbers (After reseed: expect an empty set)
    - Each row is one invoice number that's used by more than one invoice.
    - Each row shows the number and how many invoices use it.
    - A good order doesn't change the result.
    - Invoices with no number don't count as sharing one. Query A already catches those.
D: invoices whose total doesn't match their own lines (After reseed: expect an empty set)
    - Each row shows the invoice's total and what its lines add up to (unit price times quantity).
    - An invoice with a total and no lines counts as a mismatch, because its lines add up to 0.
    - Invoices with no total aren't listed here. Query A already catches those.
    - Full-price orders only. Discounts aren't handled yet, so a good discounted order can show up.
*/

SELECT invoices.id, invoices.invoice_number, invoices.subtotal, invoices.total
FROM invoices
WHERE invoices.invoice_number IS NULL OR invoices.total IS NULL;

SELECT invoices.id, invoices.invoice_number, invoices.subtotal, invoices.total
FROM invoices
WHERE invoices.subtotal IS NULL;

SELECT invoices.invoice_number, COUNT(invoices.invoice_number) AS invoice_count
FROM invoices
GROUP BY invoices.invoice_number
HAVING invoice_count > 1;

SELECT invoices.id, 
invoice_number,
total,
COALESCE(SUM(unit_price*quantity),0) AS calc_total
FROM invoices
LEFT JOIN invoice_items ON invoices.id = invoice_items.invoice_id
GROUP BY invoices.id
HAVING total != calc_total;