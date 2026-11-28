\set id random(1, 200000)
SELECT val FROM wl WHERE id = :id;
