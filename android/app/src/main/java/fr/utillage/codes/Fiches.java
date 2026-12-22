package fr.utillage.codes;

import android.content.ContentValues;
import android.content.Intent;
import android.provider.ContactsContract;
import android.provider.ContactsContract.CommonDataKinds.Email;
import android.provider.ContactsContract.CommonDataKinds.Organization;
import android.provider.ContactsContract.CommonDataKinds.Phone;
import android.provider.ContactsContract.CommonDataKinds.StructuredPostal;
import android.provider.ContactsContract.CommonDataKinds.Website;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.util.ArrayList;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Côté Android des fiches contacts (Appli-qr-code). Rien ici ne garde de donnée.
 *  - lire(url, suivre) : lit une page pour la page (le WebView refuse de lire un autre site que le sien).
 *    « suivre » s'arrête au premier lien Google Maps complet : c'est lui qui porte le nom et la position.
 *  - contact(fiche) : prépare l'écran « Nouveau contact » de l'appli Contacts, étiquettes comprises.
 *    Aucune permission : l'utilisateur vérifie et enregistre lui-même, dans le compte de son choix.
 */
public final class Fiches {
    private Fiches() { }
    private static final int MAX = 3 * 1024 * 1024;
    private static final String NAVIGATEUR = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";

    public static JSONObject lire(String adresse, boolean suivre) {
        JSONObject r = new JSONObject();
        try {
            try {
                String u = adresse;
                for (int saut = 0; saut < 8; saut++) {
                    URL url = new URL(u);
                    String p = url.getProtocol();
                    if (!"https".equals(p) && !"http".equals(p)) throw new Exception("adresse refusée");
                    if (suivre && estMapsLong(url)) { r.put("ok", true); r.put("url", u); return r; }
                    HttpURLConnection c = (HttpURLConnection) url.openConnection();
                    c.setInstanceFollowRedirects(false);
                    c.setConnectTimeout(12000); c.setReadTimeout(15000);
                    c.setRequestProperty("User-Agent", NAVIGATEUR);
                    c.setRequestProperty("Accept-Language", "fr-FR,fr;q=0.9");
                    int code = c.getResponseCode();
                    if (code >= 300 && code < 400 && c.getHeaderField("Location") != null) {
                        u = new URL(url, c.getHeaderField("Location")).toString(); c.disconnect();
                        if (suivre && u.contains("consent.google.")) { Matcher m = Pattern.compile("[?&]continue=([^&]+)").matcher(u); if (m.find()) u = java.net.URLDecoder.decode(m.group(1), "UTF-8"); r.put("ok", true); r.put("url", u); return r; }
                        continue;
                    }
                    r.put("url", u); r.put("code", code);
                    if (suivre) { c.disconnect(); r.put("ok", code < 400); if (code >= 400) r.put("message", "lien introuvable (" + code + ")"); return r; }
                    InputStream i = code >= 400 ? c.getErrorStream() : c.getInputStream();
                    ByteArrayOutputStream o = new ByteArrayOutputStream();
                    if (i != null) { byte[] b = new byte[16384]; int n; while ((n = i.read(b)) > 0 && o.size() < MAX) o.write(b, 0, n); i.close(); }
                    String type = c.getContentType() == null ? "" : c.getContentType();
                    Matcher m = Pattern.compile("charset=([\\w-]+)", Pattern.CASE_INSENSITIVE).matcher(type);
                    Charset cs = Charset.forName("UTF-8");
                    try { if (m.find()) cs = Charset.forName(m.group(1)); } catch (Exception ignore) { }
                    r.put("type", type); r.put("texte", new String(o.toByteArray(), cs));
                    r.put("ok", code < 400); if (code >= 400) r.put("message", "le site répond " + code);
                    c.disconnect();
                    return r;
                }
                throw new Exception("trop de redirections");
            } catch (java.net.UnknownHostException e) {
                r.put("ok", false); r.put("message", "pas de connexion Internet");
            } catch (java.net.SocketTimeoutException e) {
                r.put("ok", false); r.put("message", "le site ne répond pas");
            } catch (Exception e) {
                r.put("ok", false); r.put("message", e.getMessage() == null ? "erreur" : e.getMessage());
            }
        } catch (org.json.JSONException ignore) { }
        return r;
    }

    private static boolean estMapsLong(URL u) {
        String h = u.getHost().toLowerCase(Locale.ROOT), p = u.getPath();
        return (h.startsWith("www.google.") || h.startsWith("google.") || h.startsWith("maps.google.")) && (p.startsWith("/maps") || u.getQuery() != null && u.getQuery().contains("q="));
    }

    /** fiche : { nom, societe, fonction, note, tels:[{v,qui}], mails:[{v,qui}], adresses:[{lib,rue,cp,ville,pays,complement}], sites:[{v,lib}] } */
    public static Intent contact(JSONObject f) {
        Intent i = new Intent(Intent.ACTION_INSERT, ContactsContract.Contacts.CONTENT_URI);
        i.putExtra(ContactsContract.Intents.Insert.NAME, f.optString("nom"));
        i.putExtra("finishActivityOnSaveCompleted", true);
        ArrayList<ContentValues> d = new ArrayList<>();
        ContentValues o = new ContentValues();
        o.put(ContactsContract.Data.MIMETYPE, Organization.CONTENT_ITEM_TYPE);
        o.put(Organization.COMPANY, f.optString("societe")); o.put(Organization.TITLE, f.optString("fonction")); o.put(Organization.TYPE, Organization.TYPE_WORK);
        if (f.optString("societe").length() + f.optString("fonction").length() > 0) d.add(o);
        JSONArray l = f.optJSONArray("tels");
        for (int k = 0; l != null && k < l.length(); k++) {
            JSONObject t = l.optJSONObject(k); String lab = t.optString("qui"); ContentValues v = new ContentValues();
            v.put(ContactsContract.Data.MIMETYPE, Phone.CONTENT_ITEM_TYPE); v.put(Phone.NUMBER, t.optString("v"));
            if (lab.isEmpty()) v.put(Phone.TYPE, Phone.TYPE_WORK);
            else if (lab.equalsIgnoreCase("Mobile")) v.put(Phone.TYPE, Phone.TYPE_MOBILE);
            else if (lab.equalsIgnoreCase("Fax")) v.put(Phone.TYPE, Phone.TYPE_FAX_WORK);
            else { v.put(Phone.TYPE, Phone.TYPE_CUSTOM); v.put(Phone.LABEL, lab); }
            d.add(v);
        }
        l = f.optJSONArray("mails");
        for (int k = 0; l != null && k < l.length(); k++) {
            JSONObject t = l.optJSONObject(k); String lab = t.optString("qui"); ContentValues v = new ContentValues();
            v.put(ContactsContract.Data.MIMETYPE, Email.CONTENT_ITEM_TYPE); v.put(Email.ADDRESS, t.optString("v"));
            if (lab.isEmpty()) v.put(Email.TYPE, Email.TYPE_WORK); else { v.put(Email.TYPE, Email.TYPE_CUSTOM); v.put(Email.LABEL, lab); }
            d.add(v);
        }
        l = f.optJSONArray("adresses");
        for (int k = 0; l != null && k < l.length(); k++) {
            JSONObject a = l.optJSONObject(k); String lab = a.optString("lib"); ContentValues v = new ContentValues();
            v.put(ContactsContract.Data.MIMETYPE, StructuredPostal.CONTENT_ITEM_TYPE);
            String rue = a.optString("rue") + (a.optString("complement").isEmpty() ? "" : "\n" + a.optString("complement"));
            v.put(StructuredPostal.STREET, rue); v.put(StructuredPostal.POSTCODE, a.optString("cp")); v.put(StructuredPostal.CITY, a.optString("ville")); v.put(StructuredPostal.COUNTRY, a.optString("pays"));
            if (lab.isEmpty()) v.put(StructuredPostal.TYPE, StructuredPostal.TYPE_WORK); else { v.put(StructuredPostal.TYPE, StructuredPostal.TYPE_CUSTOM); v.put(StructuredPostal.LABEL, lab); }
            d.add(v);
        }
        l = f.optJSONArray("sites");
        for (int k = 0; l != null && k < l.length(); k++) {
            JSONObject t = l.optJSONObject(k); String lab = t.optString("lib"); ContentValues v = new ContentValues();
            v.put(ContactsContract.Data.MIMETYPE, Website.CONTENT_ITEM_TYPE); v.put(Website.URL, t.optString("v"));
            if (lab.isEmpty()) v.put(Website.TYPE, Website.TYPE_WORK); else { v.put(Website.TYPE, Website.TYPE_CUSTOM); v.put(Website.LABEL, lab); }
            d.add(v);
        }
        i.putParcelableArrayListExtra(ContactsContract.Intents.Insert.DATA, d);
        i.putExtra(ContactsContract.Intents.Insert.NOTES, f.optString("note"));
        return i;
    }
}
