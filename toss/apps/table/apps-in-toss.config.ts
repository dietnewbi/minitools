// 표 한 번에 — 앱인토스 미니앱 설정(꼴은 공식 예제 apps-in-toss-examples/common-apis 의 것). appName 은 콘솔에 등록할 이름과 맞춘다(사람 손 · 콘솔).
import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: 'table-in-one',
  brand: { primaryColor: '#14532D' },
  webView: {},
  permissions: [],
  webBundleDir: 'dist',
});
