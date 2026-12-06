# Suno Downloader Pro (macOS Intel – Big Sur+)

تطبيق Electron لتحميل أغاني Suno العمومية: MP3 320 / M4A / WAV 24-bit + الغلاف + الفيديو + الكلمات + المعلومات.

## البناء (GitHub Actions)
1. ارفع كل محتوى هاد المجلد (بما فيه `.github`) إلى مستودع GitHub.
2. Actions ← **Build macOS DMG** ← **Run workflow**.
3. نزّل `SunoDownloaderPro-DMG` من Artifacts، وفك الضغط للحصول على الـ DMG.

## أول تشغيل
التطبيق غير موقّع. اضغط كليك يمين على التطبيق ← **Open** ← **Open**.

## ملاحظات
- ffmpeg مدمج (ffmpeg-static)، ما كاتحتاج تثبّت والو.
- Suno كتوفر الصوت كـ MP3 فقط، إذن WAV و M4A محوَّلين من هاد المصدر (ماشي lossless حقيقي).
- الوسوم والغلاف والكلمات كيتدمجو داخل الملف (USLT للكلمات).
- استعمل التطبيق غير مع الأغاني العمومية واحترم شروط خدمة Suno.
