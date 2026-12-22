<?php

use App\Actions\Otoms\ConfirmQrisPayment;
use App\Models\Order;
use App\Models\User;
use Illuminate\Contracts\Console\Kernel;

require dirname(__DIR__, 2).'/vendor/autoload.php';
$app = require dirname(__DIR__, 2).'/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

if (! $app->environment('testing')) {
    throw new RuntimeException('The payment test worker requires the testing environment.');
}

[$script, $adminId, $orderId] = $argv;
$admin = User::query()->findOrFail($adminId);
$order = Order::query()->findOrFail($orderId);

echo "ready\n";
flush();

$result = $app->make(ConfirmQrisPayment::class)->handle($admin, $order, $order->total_price);

echo $result->order_status->value.PHP_EOL;
