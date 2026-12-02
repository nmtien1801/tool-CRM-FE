# Doc:

1. Mua tên miền

# build

npm run build
cd C:\Users\Admin\Desktop\test\tool\tool-CRM\tool-CRM
npm run dist

# dev

npm run dev

git tag v1.0.0
git push origin v1.0.0

npx sequelize-cli db:migrate --to migrate_customer_mst_cccd.js
npx sequelize-cli db:migrate --to migrate_purchase_history_exchange_date.js
npx sequelize-cli db:migrate --to migrate_expenses.js
