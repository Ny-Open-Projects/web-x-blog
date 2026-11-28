-- Lesson 2-3 demo: data masking in pure SQL (finance-grade PII protection)
CREATE TABLE customers (
    id      serial PRIMARY KEY,
    name    text NOT NULL,
    phone   text NOT NULL,
    id_card text NOT NULL
);

INSERT INTO customers (name, phone, id_card) VALUES
    ('alice', '13812345678', '110101199001011234'),
    ('bob',   '13987654321', '310101199202022345');

SELECT name,
       overlay(phone placing '****' from 4 for 4)            AS phone_masked,
       left(id_card, 6) || '********' || right(id_card, 4)   AS id_card_masked
FROM customers
ORDER BY id;
