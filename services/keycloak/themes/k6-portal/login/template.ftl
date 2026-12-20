<#import "field.ftl" as field>
<#macro username>
  <#assign label>
    <#if !realm.loginWithEmailAllowed>${msg("username")}<#elseif !realm.registrationEmailAsUsername>${msg("usernameOrEmail")}<#else>${msg("email")}</#if>
  </#assign>
  <@field.group name="username" label=label>
    <div class="${properties.kcInputGroup}">
      <div class="${properties.kcInputGroupItemClass} ${properties.kcFill}">
        <span class="${properties.kcInputClass} ${properties.kcFormReadOnlyClass}">
          <input id="kc-attempted-username" value="${auth.attemptedUsername}" readonly>
        </span>
      </div>
      <div class="${properties.kcInputGroupItemClass}">
        <button id="reset-login" class="${properties.kcFormPasswordVisibilityButtonClass} kc-login-tooltip" type="button"
              aria-label="${msg('restartLoginTooltip')}" onclick="location.href='${url.loginRestartFlowUrl}'">
            <i class="fa-sync-alt fas" aria-hidden="true"></i>
            <span class="kc-tooltip-text">${msg("restartLoginTooltip")}</span>
        </button>
      </div>
    </div>
  </@field.group>
</#macro>

<#macro registrationLayout bodyClass="" displayInfo=false displayMessage=true displayRequiredFields=false>
<#assign clientId = (client.clientId)!"" />
<#assign isEn = ((locale.currentLanguageTag)!"vi")?lower_case?starts_with("en") />
<#if clientId == "k6-demo-app">
  <#assign portalKey = "ctdt" />
  <#assign portalTag = isEn?then("CTDT PORTAL", "CỔNG CTĐT") />
  <#assign portalName = isEn?then("Curriculum Management Portal", "Hệ thống Quản lý CTĐT") />
  <#assign portalDesc = isEn?then("Centralized academic platform for reviewing, editing, and auditing course syllabi by department.", "Nền tảng học vụ quản lý, biên tập và đối chiếu quyền truy cập đề cương học phần theo từng Khoa.") />
  <#assign formHeading = isEn?then("Sign in to CTDT", "Đăng nhập hệ thống CTĐT") />
  <#assign formSub = isEn?then("Enter your university credentials to continue.", "Nhập tài khoản học vụ được cấp để tiếp tục.") />
  <#assign feat1Title = isEn?then("Department-scoped syllabi", "Đề cương theo Khoa quản lý") />
  <#assign feat1Desc = isEn?then("Lecturers view and edit syllabi belonging to their primary department.", "Giảng viên tra cứu và cập nhật đề cương thuộc Khoa chính phụ trách.") />
  <#assign feat2Title = isEn?then("Fine-grained authorization", "Kiểm soát quyền chi tiết") />
  <#assign feat2Desc = isEn?then("Every request is verified server-side via Policy Enforcement Point.", "Mọi thao tác xem và sửa đều được thẩm định chặt chẽ ở máy chủ.") />
  <#assign feat3Title = isEn?then("Transparent audit trail", "Nhật ký truy cập minh bạch") />
  <#assign feat3Desc = isEn?then("Decisions, reasons, and latency metrics are recorded consistently.", "Ghi nhận đầy đủ quyết định, lý do từ chối và thông số hiệu năng.") />
  <#assign portalFooter = isEn?then("Academic Identity Service · Curriculum Management Portal", "Dịch vụ Xác thực Học vụ · Hệ thống Quản lý CTĐT") />
<#elseif clientId == "k6-moodle">
  <#assign portalKey = "moodle" />
  <#assign portalTag = isEn?then("LMS MOODLE", "LMS MOODLE") />
  <#assign portalName = isEn?then("Moodle Learning Portal", "Hệ thống Học tập Trực tuyến") />
  <#assign portalDesc = isEn?then("Access enrolled courses, study guides, discussions, assignments, and quizzes in one place.", "Truy cập lớp học đã ghi danh, học liệu bài giảng, thảo luận, bài tập và bài kiểm tra trực tuyến.") />
  <#assign formHeading = isEn?then("Sign in to Moodle LMS", "Đăng nhập Moodle LMS") />
  <#assign formSub = isEn?then("Use your student or lecturer account to open your courses.", "Sử dụng tài khoản sinh viên hoặc giảng viên để vào khóa học.") />
  <#assign feat1Title = isEn?then("Active course access", "Truy cập khóa học đang ghi danh") />
  <#assign feat1Desc = isEn?then("Students open materials only for courses with active enrollment.", "Sinh viên xem bài giảng và làm bài tập ở các học phần còn hiệu lực.") />
  <#assign feat2Title = isEn?then("Lecturer course workspace", "Không gian giảng dạy giảng viên") />
  <#assign feat2Desc = isEn?then("Assigned lecturers manage course structure, assignments, and quizzes.", "Giảng viên phụ trách trực tiếp biên tập nội dung và đánh giá học phần.") />
  <#assign feat3Title = isEn?then("Unified university SSO", "Đăng nhập học vụ tập trung") />
  <#assign feat3Desc = isEn?then("One verified identity across LMS and Curriculum Management.", "Một tài khoản học vụ duy nhất dùng chung với cổng Quản lý CTĐT.") />
  <#assign portalFooter = isEn?then("Academic Identity Service · Moodle Learning Portal", "Dịch vụ Xác thực Học vụ · Hệ thống Học tập Trực tuyến LMS") />
<#else>
  <#assign portalKey = "default" />
  <#assign portalTag = isEn?then("UNIVERSITY SSO", "SSO HỌC VỤ") />
  <#assign portalName = isEn?then("Academic Identity Portal", "Cổng Xác thực Học vụ") />
  <#assign portalDesc = isEn?then("Single sign-on gateway for academic curriculum and online learning services.", "Cổng đăng nhập tập trung cho các hệ thống đào tạo và học tập trực tuyến.") />
  <#assign formHeading = isEn?then("Sign in", "Đăng nhập tài khoản") />
  <#assign formSub = isEn?then("Enter your university credentials to continue.", "Nhập tên đăng nhập và mật khẩu học vụ để tiếp tục.") />
  <#assign feat1Title = isEn?then("Unified account", "Một tài khoản duy nhất") />
  <#assign feat1Desc = isEn?then("Sign in once to access authorized academic applications.", "Truy cập liền mạch các ứng dụng học vụ được cấp quyền.") />
  <#assign feat2Title = isEn?then("Verified session", "Phiên làm việc an toàn") />
  <#assign feat2Desc = isEn?then("Protected with signed tokens and server-side access checks.", "Bảo vệ bằng phiên xác thực ký số và kiểm tra quyền phía máy chủ.") />
  <#assign feat3Title = isEn?then("Privacy-first feedback", "Bảo vệ thông tin cá nhân") />
  <#assign feat3Desc = isEn?then("Clear status notices without exposing other users' data.", "Phản hồi rõ ràng, tuyệt đối không để lộ thông tin người dùng khác.") />
  <#assign portalFooter = isEn?then("Academic Single Sign-On Portal", "Cổng Xác thực Học vụ Tập trung") />
</#if>
<!DOCTYPE html>
<html class="${properties.kcHtmlClass!}" lang="${(locale.currentLanguageTag)!'vi'}">

<head>
    <meta charset="utf-8">
    <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow">

    <#if properties.meta?has_content>
        <#list properties.meta?split(' ') as meta>
            <meta name="${meta?split('==')[0]}" content="${meta?split('==')[1]}"/>
        </#list>
    </#if>
    <title>${portalName} — ${isEn?then("Sign in", "Đăng nhập")}</title>
    <#if properties.stylesCommon?has_content>
        <#list properties.stylesCommon?split(' ') as style>
            <link href="${url.resourcesCommonPath}/${style}" rel="stylesheet" />
        </#list>
    </#if>
    <#if properties.styles?has_content>
        <#list properties.styles?split(' ') as style>
            <link href="${url.resourcesPath}/${style}" rel="stylesheet" />
        </#list>
    </#if>
    <script type="importmap">
        {
            "imports": {
                "rfc4648": "${url.resourcesCommonPath}/vendor/rfc4648/rfc4648.js"
            }
        }
    </script>
    <#if properties.scripts?has_content>
        <#list properties.scripts?split(' ') as script>
            <script src="${url.resourcesPath}/${script}" type="text/javascript"></script>
        </#list>
    </#if>
    <#if scripts??>
        <#list scripts as script>
            <script src="${script}" type="text/javascript"></script>
        </#list>
    </#if>
    <script type="module" src="${url.resourcesPath}/js/passwordVisibility.js"></script>
    <script type="module">
        import { checkCookiesAndSetTimer } from "${url.resourcesPath}/js/authChecker.js";
        checkCookiesAndSetTimer("${url.ssoLoginInOtherTabsUrl?no_esc}");
    </script>
</head>

<body class="k6-sso-body ${properties.kcBodyClass!}" data-client="${portalKey}">
  <div class="k6-sso-page">
    <div class="k6-sso-shell">
      <aside class="k6-sso-aside">
        <div class="k6-sso-aside-top">
          <div class="k6-sso-brand">
            <div class="k6-sso-emblem" aria-hidden="true">
              <#if portalKey == "moodle">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
                  <path d="M6 12v5c3 3 9 3 12 0v-5"/>
                </svg>
              <#else>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
                </svg>
              </#if>
            </div>
            <span class="k6-sso-tag">${portalTag}</span>
          </div>

          <h1 class="k6-sso-hero-title">${portalName}</h1>
          <p class="k6-sso-hero-desc">${portalDesc}</p>

          <ul class="k6-sso-features">
            <li class="k6-sso-feature">
              <span class="k6-sso-feature-dot" aria-hidden="true"></span>
              <div>
                <strong>${feat1Title}</strong>
                <span>${feat1Desc}</span>
              </div>
            </li>
            <li class="k6-sso-feature">
              <span class="k6-sso-feature-dot" aria-hidden="true"></span>
              <div>
                <strong>${feat2Title}</strong>
                <span>${feat2Desc}</span>
              </div>
            </li>
            <li class="k6-sso-feature">
              <span class="k6-sso-feature-dot" aria-hidden="true"></span>
              <div>
                <strong>${feat3Title}</strong>
                <span>${feat3Desc}</span>
              </div>
            </li>
          </ul>
        </div>

        <div class="k6-sso-status-bar">
          <span class="k6-sso-live-dot" aria-hidden="true"></span>
          <span>${isEn?then("Single Sign-On Ready", "Cổng xác thực sẵn sàng")}</span>
        </div>
      </aside>

      <section class="k6-sso-panel">
        <div class="k6-sso-panel-top">
          <span class="k6-sso-pill">${portalTag}</span>
          <#if realm.internationalizationEnabled && locale.supported?size gt 1>
            <div class="k6-sso-locale">
              <select
                aria-label="${msg("languages")}"
                id="login-select-toggle"
                onchange="if (this.value) window.location.href=this.value"
              >
                <#list locale.supported?sort_by("label") as l>
                  <option value="${l.url}" ${(l.languageTag == locale.currentLanguageTag)?then('selected','')}>
                    ${l.label}
                  </option>
                </#list>
              </select>
            </div>
          </#if>
        </div>

        <div class="k6-sso-panel-head">
          <h2 class="k6-sso-form-title" id="kc-page-title">${formHeading}</h2>
          <p class="k6-sso-form-sub">${formSub}</p>
        </div>

        <main class="k6-sso-main">
          <#if auth?has_content && auth.showUsername() && !auth.showResetCredentials()>
            <div class="${properties.kcFormClass} ${properties.kcContentWrapperClass}">
              <#nested "show-username">
              <@username />
            </div>
          </#if>

          <#if displayMessage && message?has_content && (message.type != 'warning' || !isAppInitiatedAction??)>
            <div class="k6-sso-alert k6-sso-alert-${message.type}" role="alert">
              <span>${kcSanitize(message.summary)?no_esc}</span>
            </div>
          </#if>

          <#nested "form">

          <#if auth?has_content && auth.showTryAnotherWayLink()>
            <form id="kc-select-try-another-way-form" action="${url.loginAction}" method="post" novalidate="novalidate">
              <input type="hidden" name="tryAnotherWay" value="on"/>
              <a id="try-another-way" href="javascript:document.forms['kc-select-try-another-way-form'].submit()"
                  class="k6-sso-secondary-link">
                ${kcSanitize(msg("doTryAnotherWay"))?no_esc}
              </a>
            </form>
          </#if>

          <#if displayInfo>
            <div id="kc-info" class="k6-sso-info">
              <#nested "info">
            </div>
          </#if>

          <div class="k6-sso-social">
            <#nested "socialProviders">
          </div>
        </main>

        <footer class="k6-sso-footer">
          <span>${portalFooter}</span>
        </footer>
      </section>
    </div>
  </div>
</body>
</html>
</#macro>
