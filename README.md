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

npx sequelize-cli db:migrate --to migrate_debts.js
npx sequelize-cli db:migrate --to migrate_expenses_payable_days.js
npx sequelize-cli db:migrate --to migrate_purchase_history_receivable_days.js