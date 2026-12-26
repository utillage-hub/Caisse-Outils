package fr.utillage.socle;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/**
 * Interface commune : tout ce qui fait entrer ou sortir un fichier de la page.
 * Sans onShowFileChooser, un bouton « choisir une image » ne fait rien dans un WebView.
 * L'application déclare un FileProvider « (paquet).fichiers » avec un chemin cache « echanges/ ».
 * Photo : prise par l'appli photo du téléphone, sans permission… sauf si l'application déclare CAMERA pour la vue en
 * direct (lecture d'un QR code) : Android exige alors l'accord aussi pour la photo. C'est géré ici.
 */
public class Fichiers {
    private final Activity ecran;
    private final int demande;
    private final String dossier;
    private ValueCallback<Uri[]> attente;
    private File photo;
    private WebChromeClient.FileChooserParams photoVoulue;   // la photo attend l'accord appareil photo
    private PermissionRequest directVoulu;                   // la vue en direct attend le même accord

    /** dossier : nom du sous-dossier dans les Téléchargements. demande : numéro réservé pour onActivityResult. */
    public Fichiers(Activity ecran, int demande, String dossier) {
        this.ecran = ecran;
        this.demande = demande;
        this.dossier = dossier;
    }

    // ---------- entrée ----------

    /** À appeler depuis WebChromeClient.onShowFileChooser. */
    public boolean choisir(ValueCallback<Uri[]> retour, WebChromeClient.FileChooserParams p) {
        if (attente != null) attente.onReceiveValue(null);
        attente = retour;
        if (p.isCaptureEnabled() && !cameraAccordee()) {
            photoVoulue = p; ecran.requestPermissions(new String[]{android.Manifest.permission.CAMERA}, demande);
            return true;
        }
        return ouvrir(p, p.isCaptureEnabled());
    }

    private boolean ouvrir(WebChromeClient.FileChooserParams p, boolean camera) {
        try {
            ecran.startActivityForResult(camera ? appareilPhoto() : selecteur(p), demande);
            return true;
        } catch (ActivityNotFoundException | IOException | SecurityException e) {
            photo = null;
            try {
                ecran.startActivityForResult(selecteur(p), demande);   // pas d'appli photo : on laisse choisir une image
                return true;
            } catch (ActivityNotFoundException e2) {
                attente = null;
                return false;
            }
        }
    }

    // ---------- appareil photo en direct (0.5.0) ----------

    /** Vrai si on peut s'en servir, ou si l'application ne déclare pas CAMERA (la photo passe alors par l'appli photo). */
    private boolean cameraAccordee() {
        if (Build.VERSION.SDK_INT < 23 || !cameraDeclaree()) return true;
        return ecran.checkSelfPermission(android.Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean cameraDeclaree() {
        try {
            String[] l = ecran.getPackageManager().getPackageInfo(ecran.getPackageName(), PackageManager.GET_PERMISSIONS).requestedPermissions;
            return l != null && java.util.Arrays.asList(l).contains(android.Manifest.permission.CAMERA);
        } catch (PackageManager.NameNotFoundException e) { return false; }
    }

    /** À appeler depuis WebChromeClient.onPermissionRequest : l'image seulement, jamais le micro, et seulement pour notre page. */
    public void direct(final PermissionRequest r, final String hote) {
        ecran.runOnUiThread(new Runnable() { public void run() {
            boolean image = java.util.Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE);
            if (!image || !cameraDeclaree() || !hote.equals(r.getOrigin().getHost())) { r.deny(); return; }
            if (cameraAccordee()) { r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE}); return; }
            if (directVoulu != null) directVoulu.deny();
            directVoulu = r; ecran.requestPermissions(new String[]{android.Manifest.permission.CAMERA}, demande);
        } });
    }

    /** À appeler depuis onRequestPermissionsResult. */
    public void accord(int code) {
        if (code != demande) return;
        boolean oui = cameraAccordee();
        PermissionRequest r = directVoulu; directVoulu = null;
        if (r != null) { if (oui) r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE}); else r.deny(); }
        WebChromeClient.FileChooserParams p = photoVoulue; photoVoulue = null;
        if (p != null) ouvrir(p, oui);   // refusé : on laisse choisir une image
    }

    private Intent appareilPhoto() throws IOException {
        photo = new File(vider(), "photo-" + System.currentTimeMillis() + ".jpg");
        Uri u = uri(photo);
        Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        i.putExtra(MediaStore.EXTRA_OUTPUT, u);
        i.setClipData(ClipData.newRawUri("", u));   // donne le droit d'écriture aussi sur les vieux Android
        i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        return i;
    }

    private Intent selecteur(WebChromeClient.FileChooserParams p) {
        photo = null;
        Intent i = new Intent(Intent.ACTION_GET_CONTENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        String[] t = p.getAcceptTypes();
        boolean images = t != null && t.length == 1 && t[0].startsWith("image/");
        // un .csv est annoncé de dix façons selon l'appli qui le fournit : on ne filtre que les images
        i.setType(images ? "image/*" : "*/*");
        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE);
        return i;
    }

    /** À appeler depuis onActivityResult. Rend true si la réponse était pour nous. */
    public boolean resultat(int code, int etat, Intent d) {
        if (code != demande) return false;
        Uri[] r = null;
        if (etat == Activity.RESULT_OK) {
            if (photo != null) {
                if (photo.length() > 0) r = new Uri[]{uri(photo)};
            } else if (d != null && d.getClipData() != null) {
                r = new Uri[d.getClipData().getItemCount()];
                for (int i = 0; i < r.length; i++) r[i] = d.getClipData().getItemAt(i).getUri();
            } else if (d != null && d.getData() != null) {
                r = new Uri[]{d.getData()};
            }
        }
        photo = null;
        if (attente != null) attente.onReceiveValue(r);
        attente = null;
        return true;
    }

    // ---------- sortie ----------

    /** Range un fichier dans les Téléchargements. Rend la phrase à montrer ; lève une erreur en français sinon. */
    public String enregistrer(String nom, String mime, String base64) throws IOException {
        byte[] o = octets(base64);
        nom = propre(nom);
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, nom);
            v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + dossier);
            v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            Uri u = ecran.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (u == null) throw new IOException("Le téléphone a refusé d'enregistrer le fichier.");
            try {
                OutputStream s = ecran.getContentResolver().openOutputStream(u);
                if (s == null) throw new IOException("Le téléphone a refusé d'enregistrer le fichier.");
                try { s.write(o); } finally { s.close(); }
                v.clear();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                ecran.getContentResolver().update(u, v, null, null);
            } catch (IOException e) {
                ecran.getContentResolver().delete(u, null, null);   // pas de fichier à moitié écrit
                throw e;
            }
        } else {
            if (Build.VERSION.SDK_INT >= 23 && ecran.checkSelfPermission(android.Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                ecran.runOnUiThread(new Runnable() {
                    public void run() { ecran.requestPermissions(new String[]{android.Manifest.permission.WRITE_EXTERNAL_STORAGE}, demande); }
                });
                throw new IOException("Accepte l'accès aux fichiers, puis recommence.");
            }
            File d = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), dossier);
            if (!d.isDirectory() && !d.mkdirs()) throw new IOException("Le dossier Téléchargements n'est pas accessible.");
            File f = new File(d, nom);
            int pt = nom.lastIndexOf('.');
            for (int k = 1; f.exists() && k < 1000; k++)
                f = new File(d, (pt > 0 ? nom.substring(0, pt) : nom) + " (" + k + ")" + (pt > 0 ? nom.substring(pt) : ""));
            ecrire(f, o);
            MediaScannerConnection.scanFile(ecran, new String[]{f.getPath()}, new String[]{mime}, null);
        }
        return "Enregistré dans Téléchargements › " + dossier;
    }

    /** Ouvre la feuille de partage du téléphone. */
    public void partager(String nom, String mime, String base64) throws IOException {
        File f = new File(vider(), propre(nom));
        ecrire(f, octets(base64));
        final Intent i = new Intent(Intent.ACTION_SEND);
        i.setType(mime);
        i.putExtra(Intent.EXTRA_STREAM, uri(f));
        i.setClipData(ClipData.newRawUri("", uri(f)));
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        final String titre = f.getName();
        ecran.runOnUiThread(new Runnable() {
            public void run() { ecran.startActivity(Intent.createChooser(i, titre)); }
        });
    }

    /** Met une image dans le presse-papiers. */
    public void copierImage(String base64) throws IOException {
        File f = new File(vider(), "image-" + System.currentTimeMillis() + ".png");
        ecrire(f, octets(base64));
        final Uri u = uri(f);
        ecran.runOnUiThread(new Runnable() {
            public void run() {
                ((ClipboardManager) ecran.getSystemService(Context.CLIPBOARD_SERVICE))
                        .setPrimaryClip(ClipData.newUri(ecran.getContentResolver(), "Image", u));
            }
        });
    }

    // ---------- petites choses ----------

    private Uri uri(File f) { return FileProvider.getUriForFile(ecran, ecran.getPackageName() + ".fichiers", f); }

    /** Dossier d'échange ; on efface ce qui date de plus d'un jour. */
    private File vider() throws IOException {
        File d = new File(ecran.getCacheDir(), "echanges");
        if (!d.isDirectory() && !d.mkdirs()) throw new IOException("Plus de place sur le téléphone.");
        File[] l = d.listFiles();
        if (l != null) for (File f : l) if (System.currentTimeMillis() - f.lastModified() > 86400000L) f.delete();
        return d;
    }

    private static byte[] octets(String b) throws IOException {
        try {
            return Base64.decode(b, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            throw new IOException("Le fichier est abîmé.");
        }
    }

    private static void ecrire(File f, byte[] o) throws IOException {
        OutputStream s = new FileOutputStream(f);
        try { s.write(o); } finally { s.close(); }
    }

    private static String propre(String nom) {
        String n = nom == null ? "" : nom.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        while (n.startsWith(".")) n = n.substring(1);
        return n.isEmpty() ? "fichier" : n;
    }
}
