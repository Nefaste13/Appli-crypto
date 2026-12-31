package fr.boussole.bulle;
import android.app.*;import android.content.*;import android.graphics.*;import android.graphics.drawable.*;import android.net.Uri;import android.os.*;import android.provider.Settings;import android.text.InputType;import android.view.*;import android.widget.*;
/** Reglage : relier Boussole, autoriser l'affichage, afficher la bulle. */
public class MainActivity extends Activity {
  LinearLayout L; float d; boolean main;
  SharedPreferences P() { return getSharedPreferences("bulle", 0); }
  protected void onCreate(Bundle b) { super.onCreate(b); d = getResources().getDisplayMetrics().density; lier(getIntent()); }
  protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); lier(i); }
  protected void onResume() { super.onResume(); dessin(); }
  // les donnees viennent d'une page web : toujours demander avant de relier
  void lier(Intent i) {
    if (i == null || !Intent.ACTION_VIEW.equals(i.getAction())) return;
    String u = i.getStringExtra("u"), t = i.getStringExtra("t"); setIntent(new Intent());
    if (u == null || t == null) return;
    demande(u.trim(), t.trim());
  }
  void demande(final String u, final String t) {
    final Uri x = Uri.parse(u);
    if (!"https".equals(x.getScheme()) || x.getHost() == null || t.isEmpty()) { dire("Adresse ou code incorrect"); return; }
    new AlertDialog.Builder(this).setTitle("Relier la bulle ?").setMessage("Serveur : " + x.getHost() + "\n\nAcceptez seulement si vous venez de toucher « Relier » dans Boussole et que c’est bien votre serveur.")
      .setNegativeButton("Annuler", null).setPositiveButton("Relier", (a, w) -> { P().edit().putString("u", u).putString("t", t).apply(); if (BubbleService.moi != null) BubbleService.moi.lier(); dire("Bulle reliée"); dessin(); }).show();
  }
  void dire(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }
  int dp(float v) { return Math.round(v * d); }
  TextView txt(String s, float sz, int c, boolean g) { TextView t = new TextView(this); t.setText(s); t.setTextSize(sz); t.setTextColor(c); t.setLineSpacing(0, 1.15f); if (g) t.setTypeface(Typeface.create("sans-serif-medium", Typeface.BOLD)); return t; }
  GradientDrawable fond(int c, float r) { GradientDrawable g = new GradientDrawable(); g.setColor(c); g.setCornerRadius(dp(r)); return g; }
  void etape(String titre, String aide, boolean ok, String bouton, View.OnClickListener f) {
    LinearLayout c = new LinearLayout(this); c.setOrientation(LinearLayout.VERTICAL); c.setPadding(dp(18), dp(16), dp(18), dp(16)); c.setBackground(fond(0xFF0C131D, 22));
    c.addView(txt((ok ? "✓  " : "") + titre, 17, ok ? 0xFF25E09A : 0xFFFFFFFF, true)); TextView a = txt(aide, 14, 0xFF8D9BAE, false); a.setPadding(0, dp(6), 0, 0); c.addView(a);
    if (bouton != null) { TextView b = txt(bouton, 15, ok ? 0xFFFFFFFF : 0xFF00243A, true); b.setGravity(Gravity.CENTER); b.setBackground(new RippleDrawable(android.content.res.ColorStateList.valueOf(0x33FFFFFF), fond(ok ? 0xFF1A2636 : 0xFF5CC8FF, 26), null)); b.setOnClickListener(f); LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, dp(50)); p.topMargin = dp(14); c.addView(b, p); }
    LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.topMargin = dp(12); L.addView(c, p);
  }
  void dessin() {
    ScrollView s = new ScrollView(this); s.setFitsSystemWindows(true); L = new LinearLayout(this); L.setOrientation(LinearLayout.VERTICAL); L.setPadding(dp(18), dp(28), dp(18), dp(28)); s.addView(L); setContentView(s);
    ImageView im = new ImageView(this); im.setImageResource(R.drawable.logo); LinearLayout.LayoutParams q = new LinearLayout.LayoutParams(dp(84), dp(84)); q.gravity = Gravity.CENTER_HORIZONTAL; L.addView(im, q);
    TextView t = txt("Bulle Boussole", 24, 0xFFFFFFFF, true); t.setGravity(Gravity.CENTER); t.setPadding(0, dp(12), 0, dp(8)); L.addView(t);
    boolean lie = P().contains("t"), vu = Settings.canDrawOverlays(this), on = BubbleService.moi != null;
    String h = lie ? Uri.parse(P().getString("u", "")).getHost() : "";
    etape("Relier Boussole", lie ? "Relié à " + h : "Dans Boussole, ouvrez Portefeuille, Trade, En cours, puis touchez « Relier » dans la carte Bulle flottante.", lie, lie ? null : "Ouvrir Boussole", v -> site());
    TextView m = txt(lie ? "Changer de serveur ou de code" : "Entrer l’adresse et le code à la main", 14, 0xFF8FDCFF, true); m.setPadding(dp(18), dp(14), dp(18), dp(6)); m.setOnClickListener(v -> main()); L.addView(m);
    etape("Afficher par-dessus les autres applis", vu ? "Autorisé" : "Android ouvre une liste : choisissez Bulle Boussole et activez l’autorisation. Si elle est grisée, ouvrez les infos de l’appli, touchez ⋮ en haut à droite, puis « Autoriser les paramètres restreints ».", vu, vu ? null : "Autoriser", v -> startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()))));
    if (!vu) { TextView r = txt("Ouvrir les infos de l’appli", 14, 0xFF8FDCFF, true); r.setPadding(dp(18), dp(14), dp(18), dp(6)); r.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())))); L.addView(r); }
    if (lie && vu) etape(on ? "La bulle est affichée" : "Tout est prêt", "Glissez-la où vous voulez. Touchez-la pour voir vos trades. Pour l’enlever, glissez-la sur la croix en bas.", on, on ? "Enlever la bulle" : "Afficher la bulle", v -> {
      if (BubbleService.moi != null) stopService(new Intent(this, BubbleService.class));
      else { if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != 0) requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1); startForegroundService(new Intent(this, BubbleService.class)); }
      v.postDelayed(this::dessin, 500); });
    TextView n = txt("La bulle peut montrer et fermer vos trades. Elle ne peut pas en ouvrir. Le code de votre serveur reste dans ce téléphone.", 13, 0xFF8D9BAE, false); n.setPadding(dp(6), dp(18), dp(6), 0); L.addView(n);
  }
  void site() { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://nefaste13.github.io/Appli-crypto/#t"))); }
  void main() {
    LinearLayout c = new LinearLayout(this); c.setOrientation(LinearLayout.VERTICAL); c.setPadding(dp(22), dp(8), dp(22), 0); final EditText u = new EditText(this), t = new EditText(this); u.setHint("https://…workers.dev"); u.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI); u.setText(P().getString("u", "")); t.setHint("Code du serveur"); t.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD); c.addView(u); c.addView(t);
    new AlertDialog.Builder(this).setTitle("Votre serveur Boussole").setMessage("Les mêmes que dans les réglages de Boussole. Jamais vos clés OKX.").setView(c).setNegativeButton("Annuler", null).setPositiveButton("Suivant", (a, w) -> demande(u.getText().toString().trim(), t.getText().toString().trim())).show();
  }
}
