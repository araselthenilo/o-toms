# O-TOMS

Ola Toast's Laravel checkout prototype. The shop is at /shop and the cashier's static QRIS verification screen is at /admin/payments.

## Local demo

Install dependencies with composer install and npm ci, then run npm run build. Copy .env.example to .env if needed and set the MySQL connection variables for an empty development database. Set DB_CONNECTION to mysql and set DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, and DB_PASSWORD to your development database settings.

    php artisan key:generate
    php artisan migrate --seed
    php artisan serve

Use customer@otoms.test or admin@otoms.test with the local-only password otoms-demo-password. The demo seeder runs only in local and testing environments. Set OTOMS_QRIS_IMAGE to the merchant's static QRIS image path when using a real merchant code. Leave it empty for a demo that makes no transfers. Delivery fees are zero in this milestone.

## Verification

    php artisan test --compact

The starter suite defaults to in-memory SQLite. To run the O-TOMS tests on MySQL, export the MySQL connection variables and use a separate disposable database named otoms_test.

    php artisan test --filter Otoms

The MySQL concurrency test rebuilds that test database and uses separate PHP processes to verify row locking. Keep the development database separate.

The first milestone ends when a paid order enters the kitchen queue. Staff can see orders in payment review. Releasing or refunding reviewed orders, on-site order entry, and kitchen updates are subsequent milestones.

## Customer signup with Gmail

The signup form accepts Gmail and other email addresses. Local email verification messages use the log mailer unless you configure a mail transport.

For **Continue with Google**:

1. Create a Web application OAuth client in Google Cloud. Under **Authorized redirect URIs**, add the exact callback for the host you browse, such as http://localhost:8000/customer/google/callback.
2. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env. Set GOOGLE_REDIRECT_URI if the callback differs from APP_URL plus /customer/google/callback.
3. Run php artisan migrate and php artisan config:clear. The Google option appears on the customer registration and login pages when both credentials are configured.

Google signup uses verified Gmail addresses. An existing password account with the same email can continue to sign in with its password.
