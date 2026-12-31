package fr.boussole.bulle;
import android.app.*;import android.content.*;import android.content.pm.ServiceInfo;import android.content.res.Configuration;import android.graphics.*;import android.graphics.drawable.*;import android.net.Uri;import android.os.*;import android.provider.Settings;import android.view.*;import android.view.animation.OvershootInterpolator;import android.webkit.*;import android.widget.*;
import java.io.*;import org.json.JSONObject;
/** Bulle deplacable et panneau des trades, par-dessus les autres applis. */
public class BubbleService extends Service {
  static BubbleService moi; static final String SITE = "https://nefaste13.github.io/Appli-crypto/";
  WindowManager wm; float d; FrameLayout bulle; TextView badge; LinearLayout panneau; WebView web; TextView croix; WindowManager.LayoutParams B, N, X; boolean deplace, ouvert, ecran = true, pret, croixVue; Handler h = new Handler(Looper.getMainLooper()); BroadcastReceiver rec;
  final Runnable tic = new Runnable() { public void run() { if (ecran && pret) js("bul.tic()"); if (ecran) h.postDelayed(this, 1000); } };
  public IBinder onBind(Intent i) { return null; }
  int dp(float v) { return Math.round(v * d); }
  SharedPreferences P() { return getSharedPreferences("bulle", 0); }
  Point taille() { Point p = new Point(); if (Build.VERSION.SDK_INT >= 30) { Rect r = wm.getMaximumWindowMetrics().getBounds(); p.set(r.width(), r.height()); } else wm.getDefaultDisplay().getRealSize(p); return p; }
  public void onCreate() {
    super.onCreate(); d = getResources().getDisplayMetrics().density; wm = getSystemService(WindowManager.class);
    NotificationManager nm = getSystemService(NotificationManager.class); NotificationChannel c = new NotificationChannel("bulle", "Bulle affichée", NotificationManager.IMPORTANCE_LOW); c.setShowBadge(false); nm.createNotificationChannel(c);
    PendingIntent o = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE), s = PendingIntent.getService(this, 1, new Intent(this, BubbleService.class).setAction("stop"), PendingIntent.FLAG_IMMUTABLE);
    Notification n = new Notification.Builder(this, "bulle").setSmallIcon(R.drawable.ic_n).setContentTitle("Bulle Boussole").setContentText("Vos trades restent à portée de doigt").setContentIntent(o).setOngoing(true).addAction(new Notification.Action.Builder(null, "Enlever la bulle", s).build()).build();
    if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(1, n);
    if (!Settings.canDrawOverlays(this)) { stopSelf(); return; }
    moi = this; creerWeb(); creerBulle();
    rec = new BroadcastReceiver() { public void onReceive(Context x, Intent i) { ecran = !Intent.ACTION_SCREEN_OFF.equals(i.getAction()); if (pret) js("bul.ecran(" + ecran + ")"); h.removeCallbacks(tic); if (ecran) h.post(tic); } };
    IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF); f.addAction(Intent.ACTION_SCREEN_ON); registerReceiver(rec, f); h.post(tic);
  }
  public int onStartCommand(Intent i, int f, int id) { if (i != null && "stop".equals(i.getAction())) { stopSelf(); return START_NOT_STICKY; } return moi == null ? START_NOT_STICKY : START_STICKY; }
  public void onDestroy() { moi = null; h.removeCallbacksAndMessages(null); if (rec != null) unregisterReceiver(rec); for (View v : new View[]{bulle, panneau, croix}) if (v != null && v.isAttachedToWindow()) wm.removeViewImmediate(v); if (web != null) web.destroy(); super.onDestroy(); }
  WindowManager.LayoutParams lp(int w, int hh) { WindowManager.LayoutParams p = new WindowManager.LayoutParams(w, hh, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED, PixelFormat.TRANSLUCENT); p.gravity = Gravity.TOP | Gravity.LEFT; if (Build.VERSION.SDK_INT >= 28) p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES; return p; }
  GradientDrawable rond(int c, float r) { GradientDrawable g = new GradientDrawable(); g.setColor(c); g.setCornerRadius(dp(r)); return g; }
  void vib(int ms) { try { getSystemService(Vibrator.class).vibrate(VibrationEffect.createOneShot(ms, 90)); } catch (Exception e) { } }
  int borne(int v, int a, int b) { return Math.max(a, Math.min(Math.max(a, b), v)); }
  // position gardee en proportion de l'ecran, pour rester juste quand le telephone tourne
  void poserBulle() { Point t = taille(); int w = dp(68), hh = dp(76); B.x = borne(Math.round(P().getFloat("x", 1f) * (t.x - w)), 0, t.x - w); B.y = borne(Math.round(P().getFloat("y", .3f) * (t.y - hh)), 0, t.y - hh); }
  void creerBulle() {
    bulle = new FrameLayout(this); ImageView im = new ImageView(this); im.setImageResource(R.drawable.logo); im.setBackground(rond(0xFF000000, 40)); im.setPadding(dp(1), dp(1), dp(1), dp(1)); im.setElevation(dp(6)); im.setOutlineProvider(ViewOutlineProvider.BACKGROUND);
    FrameLayout.LayoutParams q = new FrameLayout.LayoutParams(dp(56), dp(56), Gravity.TOP | Gravity.CENTER_HORIZONTAL); q.topMargin = dp(4); bulle.addView(im, q);
    badge = new TextView(this); badge.setTextSize(11.5f); badge.setTypeface(Typeface.create("sans-serif-medium", Typeface.BOLD)); badge.setGravity(Gravity.CENTER); badge.setSingleLine(); badge.setPadding(dp(7), dp(2), dp(7), dp(2)); badge.setElevation(dp(8)); badge.setVisibility(View.GONE); bulle.addView(badge, new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL));
    bulle.setContentDescription("Bulle Boussole, touchez pour voir vos trades"); B = lp(dp(68), dp(76)); poserBulle();
    final int sl = ViewConfiguration.get(this).getScaledTouchSlop();
    bulle.setOnTouchListener(new View.OnTouchListener() { float x0, y0; int bx, by; boolean g, sur;
      void suivre(View v, MotionEvent e) { float dx = e.getRawX() - x0, dy = e.getRawY() - y0; if (!g && Math.hypot(dx, dy) < sl) return; if (!g) { g = true; vib(12); croix(true); } Point t = taille(); B.x = borne(bx + Math.round(dx), 0, t.x - v.getWidth()); B.y = borne(by + Math.round(dy), 0, t.y - v.getHeight()); wm.updateViewLayout(bulle, B);
          boolean s = Math.hypot(B.x + v.getWidth() / 2f - (X.x + X.width / 2f), B.y + v.getHeight() / 2f - (X.y + X.height / 2f)) < dp(52); if (s != sur) { sur = s; if (s) vib(25); croix.animate().scaleX(s ? 1.25f : 1).scaleY(s ? 1.25f : 1).setDuration(120); } }
      public boolean onTouch(View v, MotionEvent e) { switch (e.getActionMasked()) {
        case MotionEvent.ACTION_DOWN: x0 = e.getRawX(); y0 = e.getRawY(); bx = B.x; by = B.y; g = sur = false; v.animate().scaleX(.9f).scaleY(.9f).setDuration(90); return true;
        case MotionEvent.ACTION_MOVE: suivre(v, e); return true;
        case MotionEvent.ACTION_CANCEL: case MotionEvent.ACTION_UP: if (e.getActionMasked() == MotionEvent.ACTION_UP) suivre(v, e); v.animate().scaleX(1).scaleY(1).setDuration(220).setInterpolator(new OvershootInterpolator()); if (g) { croix(false); if (sur && e.getActionMasked() == MotionEvent.ACTION_UP) { stopSelf(); return true; } Point t = taille(); P().edit().putFloat("x", B.x / (float) Math.max(1, t.x - v.getWidth())).putFloat("y", B.y / (float) Math.max(1, t.y - v.getHeight())).apply(); } else if (e.getActionMasked() == MotionEvent.ACTION_UP) { v.performClick(); basculer(); } return true; }
        return false; } });
    wm.addView(bulle, B);
  }
  void croix(boolean v) {
    if (croix == null) { croix = new TextView(this); croix.setText("✕"); croix.setTextSize(24); croix.setTextColor(0xFFFFFFFF); croix.setGravity(Gravity.CENTER); croix.setBackground(rond(0xE6B3204A, 40)); X = lp(dp(64), dp(64)); X.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE; }
    if (v && !croixVue) { Point t = taille(); X.x = (t.x - X.width) / 2; X.y = t.y - X.height - dp(64); croix.setScaleX(1); croix.setScaleY(1); wm.addView(croix, X); croixVue = true; } else if (!v && croixVue) { wm.removeViewImmediate(croix); croixVue = false; }
  }
  void creerWeb() {
    web = new WebView(this); web.setBackgroundColor(0); web.setOverScrollMode(View.OVER_SCROLL_NEVER); WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100); web.setHapticFeedbackEnabled(true); web.setOnLongClickListener(v -> true);
    web.addJavascriptInterface(new Pont(), "Pont");
    web.setWebViewClient(new WebViewClient() {
      public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
      public void onPageFinished(WebView v, String u) { pret = true; lier(); }
      public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail x) { pret = false; ouvert = false; if (panneau != null && panneau.isAttachedToWindow()) wm.removeViewImmediate(panneau); panneau = null; web = null; h.post(() -> creerWeb()); return true; }
    });
    // meme origine que Boussole : le serveur n'accepte que ce site
    web.loadDataWithBaseURL(SITE, lire(), "text/html", "utf-8", null);
    LinearLayout p = new LinearLayout(this); p.setOrientation(LinearLayout.VERTICAL); p.setBackground(rond(0xFF070C14, 26)); p.setClipToOutline(true); p.setElevation(dp(10));
    FrameLayout tire = new FrameLayout(this); View t = new View(this); t.setBackground(rond(0xFF41506A, 3)); tire.addView(t, new FrameLayout.LayoutParams(dp(44), dp(5), Gravity.CENTER)); p.addView(tire, new LinearLayout.LayoutParams(-1, dp(26))); p.addView(web, new LinearLayout.LayoutParams(-1, 0, 1)); panneau = p; ranger();
    tire.setOnTouchListener(new View.OnTouchListener() { float x0, y0; int bx, by; public boolean onTouch(View v, MotionEvent e) { if (e.getActionMasked() == 0) { x0 = e.getRawX(); y0 = e.getRawY(); bx = N.x; by = N.y; } else if (e.getActionMasked() == 2 || e.getActionMasked() == 1) { deplace = true; Point t = taille(); N.x = borne(bx + Math.round(e.getRawX() - x0), 0, t.x - N.width); N.y = borne(by + Math.round(e.getRawY() - y0), dp(24), t.y - N.height); wm.updateViewLayout(panneau, N); } return true; } });
  }
  String lire() { try (InputStream i = getAssets().open("bulle.html")) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[8192]; int n; while ((n = i.read(b)) > 0) o.write(b, 0, n); return o.toString("UTF-8"); } catch (IOException e) { return ""; } }
  void js(String s) { if (web != null) web.evaluateJavascript(s, null); }
  void lier() { if (pret) js("bul.lier(" + JSONObject.quote(P().getString("u", "")) + "," + JSONObject.quote(P().getString("t", "")) + ")"); }
  int haut = 260;
  void placer() { Point t = taille(); N.width = Math.min(dp(356), t.x - dp(16)); N.height = borne(dp(haut + 26), dp(150), Math.round(t.y * .72f)); int hb = dp(76); N.x = borne(B.x + dp(34) - N.width / 2, dp(8), t.x - N.width - dp(8)); N.y = B.y + hb + dp(6) + N.height <= t.y - dp(24) ? B.y + hb + dp(6) : Math.max(dp(30), B.y - N.height - dp(6)); }
  // refermee, la page garde une fenetre invisible d'un point : sinon Android ralentit ses prix
  void ranger() { if (panneau == null) return; if (N == null) N = lp(1, 1); N.width = N.height = 1; N.x = N.y = 0; N.alpha = 0; N.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE; panneau.animate().cancel(); if (panneau.isAttachedToWindow()) wm.updateViewLayout(panneau, N); else wm.addView(panneau, N); }
  void basculer() {
    if (panneau == null) return; vib(10);
    if (ouvert) { ouvert = false; js("bul.vu(false)"); ranger(); return; }
    if (N == null) N = lp(0, 0); deplace = false; placer(); panneau.setAlpha(0); panneau.setScaleX(.92f); panneau.setScaleY(.92f); N.alpha = 1; N.flags &= ~WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE; if (panneau.isAttachedToWindow()) wm.updateViewLayout(panneau, N); else wm.addView(panneau, N); panneau.animate().alpha(1).scaleX(1).scaleY(1).setDuration(170); ouvert = true; js("bul.vu(true)"); h.removeCallbacks(tic); h.post(tic);
  }
  public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); if (bulle == null) return; poserBulle(); wm.updateViewLayout(bulle, B); if (ouvert) { placer(); wm.updateViewLayout(panneau, N); } }
  class Pont {
    @JavascriptInterface public void badge(final String s, final int g) { h.post(() -> { if (badge == null) return; badge.setVisibility(s.isEmpty() ? View.GONE : View.VISIBLE); badge.setText(s); badge.setTextColor(g > 0 ? 0xFF00291A : g < 0 ? 0xFF2A0410 : 0xFFFFFFFF); badge.setBackground(rond(g > 0 ? 0xFF25E09A : g < 0 ? 0xFFFF5C81 : 0xFF1A2636, 12)); }); }
    @JavascriptInterface public void hauteur(final int v) { h.post(() -> { if (v == haut) return; haut = v; if (ouvert) { int x = N.x, y = N.y; placer(); if (deplace) { Point t = taille(); N.x = x; N.y = borne(y, dp(24), t.y - N.height); } wm.updateViewLayout(panneau, N); } }); }
    @JavascriptInterface public void fermer() { h.post(() -> { if (ouvert) basculer(); }); }
    @JavascriptInterface public void vibre(int ms) { h.post(() -> vib(Math.min(200, ms))); }
    @JavascriptInterface public void ouvrir() { h.post(() -> { if (ouvert) basculer(); startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(SITE + "#t")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }); }
  }
}
