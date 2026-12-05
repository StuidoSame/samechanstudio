# SAME STUDIO 웹사이트 개인정보 고지 검토안

2026-12-03 KST · 편집·법적 검토용 초안. 아래 다섯 문안은 Phase 4에서 수정한 Contact가 운영에 반영되는 릴리스 기준이다. 현재 웹사이트의 [공개 정책](https://samestudio.kr/privacy/)과 모바일 앱별 정책은 이 초안의 적용 대상에서 제외한다.

공개 전에 운영 주체의 표기와 적용일, Cloudflare의 실제 로그 항목·보관 기간·내보내기·처리 위치, 문의 메일 수신 후 보관·삭제 절차를 확인해야 한다. 필요한 경우 해당 지역의 사용자 권리, 처리 근거와 국외 처리 고지를 검토한 후 다섯 언어에 같은 변경을 적용한다. 현재 확인되지 않은 기간과 법적 조건은 문안에 넣지 않았다. [웹사이트 데이터 조사 근거](FINAL_STABILIZATION_PHASE_4.md#c-개인정보와-라이선스).

## 공개 승인 항목

| 검토 항목 | 확인한 내용과 운영자 결정 사항 |
| --- | --- |
| 운영자와 적용일 | SAME STUDIO 및 `contact@samestudio.kr`는 기존 웹사이트 표기다. 공개에 사용할 운영 주체의 정식 명칭, 적용일, 필요 시 사용자 권리와 처리 근거를 확정한다. |
| Cloudflare 로그 | 요청 전달과 연결 보호에 Cloudflare를 사용한다. 저장소의 설정은 observability를 활성화한다. 실제 운영에서 수집하는 invocation·custom log의 항목, 샘플링·마스킹, 접근자, 내보내기·처리 위치, 보관·삭제 주기를 운영자가 확인한다. |
| 문의 이메일 | 검증한 보호판은 브라우저에서 초안을 만들고 Contact에만 복사를 제공한다. 발송 후 실제 수신 채널, 메시지 접근자, 보관 기간과 삭제 절차를 운영자가 확인한다. 운영 Contact에서 보호판이 활성화된 뒤 이 동작을 고지한다. |
| 로컬 데이터와 외부 처리 | 로케일 쿠키는 최대 365일로 구성되어 있고, 테마·글자 크기·위젯 위치·게임 설정 등 UI 설정은 브라우저 저장소에 남는다. 게임 진행·완료 기록과 Drum 저장 연주 이벤트·프리셋은 사이트 Origin의 IndexedDB에 저장되며, 이전 버전에서 옮긴 키의 기존 `localStorage` 값도 복구를 위해 보존된다. 브라우저의 사이트 데이터 관리가 이 저장 데이터에 적용된다. Apple·Google 스토어 이미지 요청이 있을 수 있다. 사이트 데이터 관리 안내와 실제 운영 정책의 일치를 확인한다. |
| 문안 및 적용 범위 | 아래 한국어를 검토 기준 문안으로 삼고 영어·일본어·중국어 간체·번체를 함께 승인한다. 적용 후보는 `/privacy/`의 Studio 범위이며 `/privacy/?app=studio`에서도 같은 고지를 제공한다. 앱을 선택한 개인정보 페이지와 PULTO의 별도 정책·적용일은 기존 범위를 유지한다. |

공개 승인 이후 Studio 범위에만 반영하고, 직접 요청의 SSR과 데스크톱에서 연 화면 모두에서 다섯 언어를 검증한다. 기존 `/privacy.html` 별칭과 PULTO 진입 링크의 경로·쿼리·앵커를 유지한다.

## 한국어 · `ko`

**SAME STUDIO 웹사이트 개인정보 안내**

이 안내는 SAME STUDIO가 운영하는 `samestudio.kr` 웹사이트에 적용됩니다. 모바일 앱의 개인정보 처리는 각 앱의 개인정보처리방침에서 확인할 수 있습니다.

웹페이지를 제공하고 연결을 보호하기 위해 Cloudflare를 사용합니다. 페이지를 요청하면 서비스 제공 과정에서 IP 주소, 요청한 주소, 브라우저 관련 정보가 처리될 수 있습니다.

웹사이트는 표시 언어를 정하기 위해 브라우저가 보내는 선호 언어와 저장된 언어 선택을 사용합니다. 선택한 언어는 브라우저 저장소 및 최대 1년으로 설정된 사이트 자체 쿠키에 저장됩니다. 테마, 글자 크기, 위젯 위치, 게임 설정 등 UI 설정은 브라우저 저장소에 남습니다. 게임 진행과 완료 기록, Drum에 저장한 연주 이벤트와 프리셋은 이 사이트 Origin의 IndexedDB에 저장됩니다. 이전 버전에서 옮긴 키의 기존 `localStorage` 값도 복구를 위해 보존됩니다. 페이지 전환에는 세션 저장소를 사용합니다. 게임 기록과 Drum 저장 연주 이벤트·프리셋은 사이트 서버로 전송되지 않습니다. 브라우저에서 이 사이트의 데이터를 지우면 저장된 설정과 기록도 삭제될 수 있습니다.

문의와 계정 삭제 양식은 브라우저에서 이메일 초안을 준비합니다. 사이트 서버에는 양식 초안을 제출하지 않습니다. 지원되는 환경에서는 두 양식 모두 메일 앱에서 초안을 열 수 있습니다. 문의 양식에서는 초안을 복사할 수도 있습니다. 사용자가 메일을 보내면 발송에 사용한 이메일 서비스와 수신자가 메시지를 처리합니다. SAME STUDIO는 받은 메일을 문의와 삭제 요청을 처리하는 데 사용합니다.

스토어 화면의 이미지를 표시할 때 브라우저가 Apple 또는 Google의 이미지 서버에 접속할 수 있습니다. 외부 링크를 열면 이용하는 서비스의 개인정보처리방침이 적용됩니다.

이 웹사이트의 개인정보 처리에 대한 문의는 `contact@samestudio.kr`로 보내 주세요.

## English · `en`

**SAME STUDIO website privacy notice**

This notice applies to `samestudio.kr`, the website operated by SAME STUDIO. For information about a mobile app, see that app’s privacy policy.

We use Cloudflare to deliver web pages and protect connections. When you request a page, information such as your IP address, the requested address and browser details may be processed to provide the service.

The website uses your browser’s preferred languages and your saved choice to select a display language. Your chosen language is saved in browser storage and in a first-party cookie configured to last for up to one year. Your theme, text size, widget positions, game settings and other UI settings are kept in browser storage. Game progress and completed records, along with Drum performance events and presets you save, are stored in IndexedDB for this website’s origin. Existing `localStorage` values for keys migrated from an earlier version are retained for recovery. The website uses session storage for page transitions. Game records and saved Drum performance events and presets are kept on this origin without being sent to the website’s server. Clearing this site’s data in your browser may remove saved settings and records.

The contact and account-deletion forms prepare an email draft in your browser. The draft is kept out of submissions to the website’s server. Where supported, either form can open the draft in your email app. The contact form also lets you copy its draft. When you send the email, the email service you use and the recipient process the message. SAME STUDIO uses the messages it receives to handle inquiries and deletion requests.

When the website displays store images, your browser may connect to Apple or Google image servers. If you follow an external link, the other service’s privacy policy applies.

For questions about privacy on this website, email `contact@samestudio.kr`.

## 日本語 · `ja`

**SAME STUDIO ウェブサイトのプライバシーに関するお知らせ**

このお知らせは、SAME STUDIO が運営する `samestudio.kr` に適用されます。モバイルアプリにおける情報の取り扱いについては、各アプリのプライバシーポリシーをご確認ください。

ウェブページの配信と接続の保護に Cloudflare を利用しています。ページにアクセスすると、サービスの提供に伴い、IP アドレス、リクエスト先のアドレス、ブラウザーに関する情報が処理される場合があります。

サイトでは、ブラウザーの優先言語と保存済みの言語設定を使って表示言語を選びます。選んだ言語は、ブラウザーのストレージと、有効期間を最長 1 年に設定した当サイトの Cookie に保存されます。テーマ、文字サイズ、ウィジェットの位置、ゲーム設定などの UI 設定はブラウザーのストレージに保存されます。ゲームの進行状況と完了記録、および Drum に保存した演奏イベントとプリセットは、このサイトの Origin の IndexedDB に保存されます。以前のバージョンから移行したキーの既存の `localStorage` 値も、復元用に保持されます。ページの切り替えにはセッションストレージを使用します。ゲームの記録と保存した Drum の演奏イベント・プリセットは、この Origin に保持され、サイトのサーバーには送信されません。ブラウザーの設定から当サイトのデータを削除すると、保存した設定や記録が削除されることがあります。

お問い合わせフォームとアカウント削除フォームでは、ブラウザー上でメールの下書きを作成します。下書きがサイトのサーバーに送信されることはありません。対応する環境では、どちらのフォームもメールアプリで下書きを開けます。お問い合わせフォームでは、下書きのコピーもできます。メールを送信すると、ご利用のメールサービスと受信者がその内容を取り扱います。SAME STUDIO は受信したメールをお問い合わせや削除依頼への対応に使用します。

ストアの画像を表示する際、ブラウザーが Apple または Google の画像サーバーに接続する場合があります。外部リンクを開いた場合は、リンク先サービスのプライバシーポリシーが適用されます。

当サイトの個人情報の取り扱いに関するお問い合わせは `contact@samestudio.kr` までお送りください。

## 简体中文 · `zh-CN`

**SAME STUDIO 网站隐私说明**

本说明适用于 SAME STUDIO 运营的 `samestudio.kr` 网站。有关移动应用如何处理个人信息，请查阅各应用的隐私政策。

我们使用 Cloudflare 提供网页并保护连接。请求网页时，为提供服务，可能会处理 IP 地址、请求的地址以及浏览器相关信息。

网站根据浏览器的首选语言和已保存的语言设置选择显示语言。所选语言保存在浏览器存储和有效期设为最长一年的本站 Cookie 中。主题、字号、小组件的位置、游戏设置等 UI 设置保存在浏览器存储中。游戏进度和完成记录，以及保存在 Drum 中的演奏事件和预设，存储在本站 Origin 的 IndexedDB 中。先前版本迁移的键对应的现有 `localStorage` 值也会为恢复用途保留。页面切换使用会话存储。游戏记录以及已保存的 Drum 演奏事件和预设保存在本站 Origin，不会发送到网站服务器。在浏览器中清除本站数据可能会删除已保存的设置和记录。

联系表单和账号删除表单在浏览器中生成电子邮件草稿。草稿不会提交到网站服务器。在支持的情况下，两个表单均可在邮件应用中打开草稿。联系表单还提供复制草稿的功能。邮件发送后，您使用的邮件服务和收件人会处理邮件内容。SAME STUDIO 使用收到的邮件处理咨询和删除请求。

显示应用商店图片时，浏览器可能会连接 Apple 或 Google 的图片服务器。打开外部链接后，适用相应服务的隐私政策。

如对本网站的个人信息处理有疑问，请发送邮件至 `contact@samestudio.kr`。

## 繁體中文 · `zh-TW`

**SAME STUDIO 網站隱私說明**

本說明適用於 SAME STUDIO 營運的 `samestudio.kr` 網站。關於行動應用程式如何處理個人資料，請參閱各應用程式的隱私權政策。

我們透過 Cloudflare 提供網頁並保護連線。當您要求載入網頁時，為提供服務，可能會處理 IP 位址、要求的網址及瀏覽器相關資訊。

網站會依瀏覽器的偏好語言及已儲存的語言設定來選擇顯示語言。所選語言會儲存在瀏覽器儲存空間，以及有效期設定為最長一年的本站 Cookie 中。主題、字體大小、小工具位置、遊戲設定等 UI 設定儲存在瀏覽器儲存空間。遊戲進度與完成紀錄，以及儲存在 Drum 中的演奏事件與預設，會存放於本站 Origin 的 IndexedDB。先前版本遷移之鍵所對應的既有 `localStorage` 值也會為復原用途保留。頁面切換會使用工作階段儲存空間。遊戲紀錄與已儲存的 Drum 演奏事件及預設會保留在本站 Origin，不會傳送至網站伺服器。在瀏覽器中清除本站資料可能會刪除已儲存的設定與紀錄。

聯絡表單和帳號刪除表單會在瀏覽器中準備電子郵件草稿。草稿不會提交給網站伺服器。在支援的情況下，兩個表單都可透過電子郵件應用程式開啟草稿。聯絡表單也提供複製草稿的功能。寄出郵件後，您使用的電子郵件服務與收件人會處理郵件內容。SAME STUDIO 會將收到的郵件用於處理詢問及刪除請求。

顯示應用程式商店圖片時，瀏覽器可能會連線至 Apple 或 Google 的圖片伺服器。開啟外部連結後，適用該服務的隱私權政策。

若對本網站的個人資料處理有疑問，請來信 `contact@samestudio.kr`。
