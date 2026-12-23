-- Hanya untuk MySQL lokal di Docker. Prisma migrate dev membuat database bayangan sementara,
-- jadi akun aplikasi perlu hak membuat database. Jangan pakai pola ini di server sungguhan.
GRANT ALL PRIVILEGES ON *.* TO 'asah'@'%';
FLUSH PRIVILEGES;
