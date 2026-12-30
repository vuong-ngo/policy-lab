<?php
namespace auth_k6;

defined('MOODLE_INTERNAL') || die();

final class course_access {
    // Per PHP request only. A later request must check the current policy again.
    private static array $approved = [];

    /** Evaluate even the requests Moodle would redirect to enrolment before after_require_login. */
    public static function before_course_page(\core\hook\after_config $hook): void {
        global $DB, $SCRIPT;
        if (CLI_SCRIPT || !in_array($SCRIPT, ['/course/view.php', '/course/edit.php'], true) ||
                !isloggedin() || isguestuser() || is_siteadmin()) {
            return;
        }
        $id = optional_param('id', 0, PARAM_INT);
        $match = $id ? ['id' => $id] : [];
        if ($SCRIPT === '/course/view.php') {
            // Match Moodle 4.5 course/view.php lookup precedence.
            $name = optional_param('name', '', PARAM_TEXT);
            $idnumber = optional_param('idnumber', '', PARAM_RAW);
            if ($name !== '') {
                $match = ['shortname' => $name];
            } else if ($idnumber !== '') {
                $match = ['idnumber' => $idnumber];
            }
        }
        if ($match && ($course = $DB->get_record('course', $match, 'id, shortname'))) {
            self::check($course);
        }
    }

    public static function check(object $course): void {
        global $CFG, $SESSION, $USER, $SCRIPT;
        if (CLI_SCRIPT || empty($course->id) || $course->id == SITEID || is_siteadmin()) {
            return;
        }
        $action = in_array($SCRIPT, ['/course/edit.php', '/course/modedit.php'], true) ? 'edit' : 'view';
        $key = $USER->id . ':' . $course->id . ':' . $action . ':' . $course->shortname;
        if (isset(self::$approved[$key])) {
            return;
        }
        $status = 401;
        $session = $SESSION->k6access ?? [];
        if ($USER->auth === 'k6' && ($session['userid'] ?? null) == $USER->id) {
            require_once($CFG->dirroot . '/auth/k6/lib.php');
            $refreshed = false;
            if (($session['expires'] ?? 0) <= time() + 15 || empty($session['token'])) {
                $updated = self::refresh_access_token($session);
                if ($updated !== null) {
                    $session = $updated;
                    $SESSION->k6access = $session;
                    $refreshed = true;
                }
            }
            if (($session['expires'] ?? 0) > time() && !empty($session['token'])) {
                $status = 503;
                $resource = ['type' => 'course', 'id' => $course->shortname];
                $payload = json_encode(compact('action', 'resource'), JSON_THROW_ON_ERROR);
                try {
                    $response = auth_k6_request(
                        getenv('K6_API_URL') . '/api/authorize',
                        $payload,
                        ['Content-Type: application/json', 'Authorization: Bearer ' . $session['token']]
                    );
                    if ($response['status'] === 401 && !$refreshed) {
                        $updated = self::refresh_access_token($session);
                        if ($updated !== null) {
                            $session = $updated;
                            $SESSION->k6access = $session;
                            $response = auth_k6_request(
                                getenv('K6_API_URL') . '/api/authorize',
                                $payload,
                                ['Content-Type: application/json', 'Authorization: Bearer ' . $session['token']]
                            );
                        }
                    }
                    $http_code = $response['status'];
                    if ($http_code === 200) {
                        $status = self::decision_status($response['body'], $USER->username, $action, $course->shortname);
                        if ($status === 200) {
                            self::$approved[$key] = true;
                            return;
                        }
                    } else if ($http_code === 401) {
                        $status = 401;
                    } else if ($http_code === 403) {
                        $status = 403;
                    } else {
                        $status = 503;
                    }
                } catch (\Throwable $error) {
                    // Do not include tokens or upstream payloads in the page error; never fail-open.
                    $status = 503;
                }
            }
        }
        $string_key = match ($status) {
            401 => 'expired',
            403 => 'accessdenied',
            default => 'unavailable',
        };
        // During after_config Moodle's exception renderer would turn a policy denial into HTTP 500.
        if (AJAX_SCRIPT || WS_SERVER || !in_array($SCRIPT, ['/course/view.php', '/course/edit.php'], true)) {
            throw new \moodle_exception($string_key, 'auth_k6');
        }
        status_page::render($status, get_string($string_key, 'auth_k6'), (string)($course->shortname ?? ''), $action);
        exit;
    }

    private static function refresh_access_token(array $session): ?array {
        $refresh_token = $session['refresh_token'] ?? '';
        $backchannel = getenv('K6_BACKCHANNEL');
        if (!is_string($refresh_token) || $refresh_token === '' || !$backchannel) {
            return null;
        }
        try {
            $res = auth_k6_request(
                $backchannel . '/protocol/openid-connect/token',
                http_build_query([
                    'grant_type' => 'refresh_token',
                    'client_id' => 'k6-moodle',
                    'refresh_token' => $refresh_token,
                ], '', '&')
            );
            if ($res['status'] !== 200 || empty($res['body']['access_token']) || empty($res['body']['expires_in'])) {
                return null;
            }
            $next_refresh = $res['body']['refresh_token'] ?? $refresh_token;
            return [
                'userid' => $session['userid'],
                'token' => $res['body']['access_token'],
                'refresh_token' => is_string($next_refresh) ? $next_refresh : '',
                'expires' => time() + (int)$res['body']['expires_in'],
            ];
        } catch (\Throwable $error) {
            return null;
        }
    }

    public static function decision_status(array $reply, string $username, string $action, string $course): int {
        $decision = $reply['decision'] ?? null;
        if ($decision === 'allow') {
            return 200;
        }
        if ($decision === 'deny') {
            return 403;
        }
        return 503;
    }
}
