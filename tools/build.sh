#!/bin/sh
# يبني ملف الرسم ثلاثي الأبعاد كسكربت عادي (WebView ما يقبل modules من ملفات محلية)
cd "$(dirname "$0")"
npx esbuild src/view3d.js --bundle --format=iife --minify --target=es2019 --outfile=../app/src/main/assets/www/js/view3d.bundle.js
