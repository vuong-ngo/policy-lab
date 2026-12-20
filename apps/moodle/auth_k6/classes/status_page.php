<?php
namespace auth_k6;

defined('MOODLE_INTERNAL') || die();

/**
 * Renders standalone styled HTTP 401 / 403 / 503 access pages during after_config,
 * when Moodle's full Boost page layout cannot safely render policy denials.
 */
final class status_page {
    public static function render(int $status, string $message, string $coursecode = '', string $action = ''): void {
        http_response_code($status);
        header('Content-Type: text/html; charset=utf-8');
        header('Cache-Control: no-store');

        $lang = s(current_language());
        $isvi = str_starts_with(strtolower(current_language()), 'vi');
        $meta = self::status_meta($status, $isvi);

        $homeurl = (new \moodle_url('/my/'))->out(false);
        $homelabel = get_string('myhome');
        $loginurl = (new \moodle_url('/login/index.php'))->out(false);
        $loginlabel = $isvi ? 'Đăng nhập lại' : 'Sign in again';

        $contexthtml = '';
        if ($coursecode !== '' || $action !== '') {
            $pills = [];
            if ($coursecode !== '') {
                $pills[] = '<span class="k6-meta-pill">' . s($coursecode) . '</span>';
            }
            if ($action !== '') {
                $pills[] = '<span class="k6-meta-pill">' . s(strtoupper($action)) . '</span>';
            }
            $contexthtml = '<div class="k6-meta-row">' . implode('', $pills) . '</div>';
        }

        $secondaryaction = $status === 401
            ? '<a class="k6-btn k6-btn-secondary" href="' . s($loginurl) . '">' . s($loginlabel) . '</a>'
            : '';

        echo '<!doctype html>'
            . '<html lang="' . $lang . '">'
            . '<head>'
            . '<meta charset="utf-8">'
            . '<meta name="viewport" content="width=device-width,initial-scale=1">'
            . '<title>' . s($meta['title']) . ' · Moodle LMS</title>'
            . '<style>' . self::stylesheet() . '</style>'
            . '</head>'
            . '<body>'
            . '<main class="k6-card" data-k6-status="' . $status . '">'
            . '<div class="k6-card-head">'
            . '<div class="k6-icon k6-icon-' . $meta['tone'] . '" aria-hidden="true">' . $meta['svg'] . '</div>'
            . '<span class="k6-badge k6-badge-' . $meta['tone'] . '">HTTP ' . $status . ' · ' . s($meta['label']) . '</span>'
            . '</div>'
            . '<h1>' . s($meta['title']) . '</h1>'
            . '<p class="k6-message">' . s($message) . '</p>'
            . $contexthtml
            . '<div class="k6-actions">'
            . '<a class="k6-btn k6-btn-primary" href="' . s($homeurl) . '">' . s($homelabel) . '</a>'
            . $secondaryaction
            . '</div>'
            . '<footer class="k6-footer">Policy Lab · Moodle LMS · Authorization Enforcement</footer>'
            . '</main>'
            . '</body>'
            . '</html>';
    }

    private static function status_meta(int $status, bool $isvi): array {
        if ($status === 401) {
            return [
                'tone' => 'warn',
                'label' => $isvi ? 'Hết phiên' : 'Unauthorized',
                'title' => $isvi ? 'Phiên đăng nhập đã hết hạn' : 'Authentication Required',
                'svg' => '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
            ];
        }
        if ($status === 403) {
            return [
                'tone' => 'deny',
                'label' => $isvi ? 'Từ chối truy cập' : 'Forbidden',
                'title' => $isvi ? 'Không có quyền truy cập khóa học' : 'Course Access Denied',
                'svg' => '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="9" y1="9" x2="15" y2="15"/><line x1="15" y1="9" x2="9" y2="15"/></svg>',
            ];
        }
        return [
            'tone' => 'info',
            'label' => $isvi ? 'Tạm gián đoạn' : 'Unavailable',
            'title' => $isvi ? 'Chưa thể kiểm tra quyền truy cập' : 'Authorization Service Unavailable',
            'svg' => '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
        ];
    }

    private static function stylesheet(): string {
        return '*,*::before,*::after{box-sizing:border-box}'
            . 'body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;'
            . 'font-family:"Plus Jakarta Sans","Inter",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;'
            . 'color:#0f172a;background:#f4f6f9;'
            . '-webkit-font-smoothing:antialiased}'
            . '.k6-card{width:100%;max-width:480px;background:#fff;border:1px solid #e2e8f0;border-top:4px solid #1e40af;border-radius:16px;'
            . 'padding:32px;box-shadow:0 12px 32px rgba(15,23,42,.08)}'
            . '.k6-card-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:20px}'
            . '.k6-icon{width:46px;height:46px;border-radius:14px;display:grid;place-items:center}'
            . '.k6-icon-deny{background:#fef2f2;color:#dc2626;border:1px solid #fecaca}'
            . '.k6-icon-warn{background:#fffbeb;color:#b45309;border:1px solid #fde68a}'
            . '.k6-icon-info{background:#f0f9ff;color:#0369a1;border:1px solid #bae6fd}'
            . '.k6-badge{display:inline-flex;align-items:center;padding:4px 11px;border-radius:9999px;font-size:12px;font-weight:700}'
            . '.k6-badge-deny{background:#fef2f2;color:#dc2626;border:1px solid #fecaca}'
            . '.k6-badge-warn{background:#fffbeb;color:#b45309;border:1px solid #fde68a}'
            . '.k6-badge-info{background:#f0f9ff;color:#0369a1;border:1px solid #bae6fd}'
            . 'h1{margin:0;font-size:21px;font-weight:700;letter-spacing:-.02em;line-height:1.3}'
            . '.k6-message{margin:10px 0 0;font-size:14.5px;line-height:1.65;color:#475569}'
            . '.k6-meta-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}'
            . '.k6-meta-pill{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;font-weight:600;'
            . 'padding:4px 10px;border-radius:8px;background:#f8fafc;border:1px solid #e2e8f0;color:#334155}'
            . '.k6-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:24px}'
            . '.k6-btn{display:inline-flex;align-items:center;justify-content:center;padding:10px 18px;border-radius:10px;'
            . 'font-size:14px;font-weight:600;text-decoration:none;transition:background-color 150ms ease,transform 150ms ease}'
            . '.k6-btn-primary{background:#1e40af;color:#fff}'
            . '.k6-btn-primary:hover{background:#1e3a8a;transform:translateY(-1px)}'
            . '.k6-btn-secondary{background:#fff;color:#334155;border:1px solid #cbd5e1}'
            . '.k6-btn-secondary:hover{background:#f8fafc}'
            . '.k6-footer{margin-top:26px;padding-top:16px;border-top:1px solid #edf2f7;font-size:12px;color:#94a3b8}';
    }
}
