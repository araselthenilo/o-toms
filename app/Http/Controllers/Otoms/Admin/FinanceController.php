<?php

namespace App\Http\Controllers\Otoms\Admin;

use App\Actions\Otoms\BuildFinanceReport;
use App\Http\Controllers\Controller;
use App\Http\Requests\Otoms\Admin\FinanceFilterRequest;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class FinanceController extends Controller
{
    public function index(FinanceFilterRequest $request, BuildFinanceReport $report): Response
    {
        return Inertia::render('admin/finance', $report->handle($request->filters()));
    }

    public function export(FinanceFilterRequest $request, BuildFinanceReport $report): StreamedResponse
    {
        $data = $report->forExport($request->filters());
        $generatedAt = $data['generatedAt'];
        $filename = 'laporan-keuangan-ola-toast-'.$generatedAt->format('Ymd').'.csv';

        Log::info('finance.audit', [
            'action' => 'export_csv',
            'user_id' => $request->user()?->id,
            'filters' => $data['filters'],
        ]);

        return response()->streamDownload(function () use ($data, $report, $generatedAt): void {
            $handle = fopen('php://output', 'wb');
            if ($handle === false) {
                return;
            }

            // UTF-8 BOM so Microsoft Excel parses Indonesian characters and Rupiah cleanly.
            fwrite($handle, "\xEF\xBB\xBF");

            $kpis = $data['kpis'];

            fputcsv($handle, [$this->csvCell('Laporan Keuangan Ola Toast')]);
            fputcsv($handle, [$this->csvCell('Periode'), $this->csvCell($data['rangeLabel'])]);
            fputcsv($handle, [$this->csvCell('Tanggal Ekspor (WITA)'), $this->csvCell($generatedAt->format('Y-m-d H:i:s').' WITA')]);
            fputcsv($handle, [$this->csvCell('Total Omzet Diakui'), $this->formatRupiah($kpis['totalRevenue'])]);
            fputcsv($handle, [$this->csvCell('Total Pesanan Lunas'), (string) $kpis['totalPaidOrders']]);
            fputcsv($handle, [$this->csvCell('Tunai'), $this->formatRupiah($kpis['cashRevenue']).' ('.$kpis['cashCount'].' pesanan)']);
            fputcsv($handle, [$this->csvCell('QRIS'), $this->formatRupiah($kpis['qrisRevenue']).' ('.$kpis['qrisCount'].' pesanan)']);
            fputcsv($handle, [$this->csvCell('Online'), $this->formatRupiah($kpis['onlineRevenue']).' ('.$kpis['onlineCount'].' pesanan)']);
            fputcsv($handle, [$this->csvCell('On-Site'), $this->formatRupiah($kpis['onSiteRevenue']).' ('.$kpis['onSiteCount'].' pesanan)']);
            fputcsv($handle, []);

            fputcsv($handle, [
                'Kode Pesanan',
                'Waktu Pesan (WITA)',
                'Waktu Bayar (WITA)',
                'Pelanggan',
                'Channel',
                'Tipe',
                'Metode Bayar',
                'Status',
                'Ringkasan Item',
                'Ongkir (Rp)',
                'Catatan',
                'Total (Rp)',
                'Diakui Omzet (Ya/Tidak)',
            ]);

            foreach ($data['orders'] as $order) {
                $channelLabel = $order->sales_channel === 'on_site' ? 'On-Site' : 'Online';
                $fulfillmentLabel = match ($order->fulfillment_type) {
                    'dine_in' => 'Dine-in',
                    'delivery' => 'Delivery',
                    default => 'Pickup',
                };
                $paymentLabel = ($order->payment_method ?? 'qris') === 'cash' ? 'Tunai' : 'QRIS';
                $createdWita = $order->created_at
                    ? $order->created_at->setTimezone(BuildFinanceReport::BUSINESS_TZ)->format('Y-m-d H:i:s').' WITA'
                    : '-';
                $paidWita = $order->paid_at
                    ? $order->paid_at->setTimezone(BuildFinanceReport::BUSINESS_TZ)->format('Y-m-d H:i:s').' WITA'
                    : '-';

                fputcsv($handle, [
                    $this->csvCell((string) $order->order_number),
                    $this->csvCell($createdWita),
                    $this->csvCell($paidWita),
                    $this->csvCell((string) ($order->customer?->name ?? 'Pelanggan')),
                    $this->csvCell($channelLabel),
                    $this->csvCell($fulfillmentLabel),
                    $this->csvCell($paymentLabel),
                    $this->csvCell($order->order_status->customerLabel()),
                    $this->csvCell($report->formatOrderItemsSummary($order)),
                    (int) ($order->delivery_fee ?? 0),
                    $this->csvCell((string) ($order->custom_note ?? '')),
                    (int) $order->total_price,
                    $report->isRecognizedRevenue($order) ? 'Ya' : 'Tidak',
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Cache-Control' => 'no-store, no-cache, must-revalidate',
        ]);
    }

    public function print(FinanceFilterRequest $request, BuildFinanceReport $report): View
    {
        $data = $report->forExport($request->filters());

        Log::info('finance.audit', [
            'action' => 'print_report',
            'user_id' => $request->user()?->id,
            'filters' => $data['filters'],
        ]);

        return view('otoms.print.finance-report', [
            'filters' => $data['filters'],
            'rangeLabel' => $data['rangeLabel'],
            'generatedAt' => $data['generatedAt'],
            'adminName' => $request->user()?->name ?? 'Admin',
            'kpis' => $data['kpis'],
            'orders' => $data['orders'],
            'report' => $report,
        ]);
    }

    private function csvCell(string $value): string
    {
        if ($value !== '' && in_array($value[0], ['=', '+', '-', '@'], true)) {
            return "'".$value;
        }

        return $value;
    }

    private function formatRupiah(int $amount): string
    {
        return 'Rp'.number_format($amount, 0, ',', '.');
    }
}
