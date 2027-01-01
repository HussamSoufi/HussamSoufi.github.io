"use strict";

// Load plugins
const autoprefixer = require("gulp-autoprefixer").default;
const browsersync = require("browser-sync").create();
const cleanCSS = require("gulp-clean-css");
const fs = require("fs");
const path = require("path");
const gulp = require("gulp");
const rename = require("gulp-rename");
const sass = require("gulp-sass")(require("sass"));
const { Transform } = require("stream");
const uglify = require("gulp-uglify");

// Load package.json for banner
const pkg = require('./package.json');

// Set the banner content
const banner = ['/*!\n',
  ' * Start Bootstrap - <%= pkg.title %> v<%= pkg.version %> (<%= pkg.homepage %>)\n',
  ' * Copyright 2013-' + (new Date()).getFullYear(), ' <%= pkg.author %>\n',
  ' * Licensed under <%= pkg.license %> (https://github.com/StartBootstrap/<%= pkg.name %>/blob/master/LICENSE)\n',
  ' */\n',
  '\n'
].join('');

// Put the banner in front of every file
function addBanner() {
  const text = Buffer.from(banner.replace(/<%= pkg\.(\w+) %>/g, (m, key) => pkg[key]));
  return new Transform({
    objectMode: true,
    transform(file, enc, done) {
      if (file.isBuffer()) file.contents = Buffer.concat([text, file.contents]);
      done(null, file);
    }
  });
}

// BrowserSync
function browserSync(done) {
  browsersync.init({
    server: {
      baseDir: "./"
    },
    port: 3000
  });
  done();
}

// BrowserSync reload
function browserSyncReload(done) {
  browsersync.reload();
  done();
}

// Clean vendor
function clean() {
  return fs.promises.rm("./vendor/", { recursive: true, force: true });
}

// Bring third party dependencies from node_modules into vendor directory
async function modules() {
  // Copy a folder, byte for byte (fonts are binary), keeping only what "keep" allows
  const copy = (from, to, keep = () => true) => fs.promises.cp("./node_modules/" + from, "./vendor/" + to, {
    recursive: true,
    filter: (src) => fs.statSync(src).isDirectory() || keep(path.relative("./node_modules/" + from, src))
  });
  await Promise.all([
    copy("bootstrap/dist", "bootstrap"),
    copy("@fortawesome/fontawesome-free/css", "fontawesome-free/css"),
    copy("@fortawesome/fontawesome-free/webfonts", "fontawesome-free/webfonts"),
    // only the scripts at the top of the package
    copy("jquery.easing", "jquery-easing", (file) => file.endsWith(".js") && path.dirname(file) === "."),
    copy("jquery/dist", "jquery", (file) => file !== "core.js"),
    copy("simple-line-icons/fonts", "simple-line-icons/fonts"),
    copy("simple-line-icons/css", "simple-line-icons/css")
  ]);
}

// CSS task
function css() {
  return gulp
    .src("./scss/**/*.scss")
    .pipe(sass({
      style: "expanded",
      loadPaths: ["./node_modules"],
      quietDeps: true
    }).on("error", sass.logError))
    .pipe(autoprefixer({
      cascade: false
    }))
    .pipe(addBanner())
    .pipe(gulp.dest("./css"))
    .pipe(rename({
      suffix: ".min"
    }))
    .pipe(cleanCSS())
    .pipe(gulp.dest("./css"))
    .pipe(browsersync.stream());
}

// JS task
function js() {
  return gulp
    .src([
      './js/*.js',
      '!./js/*.min.js'
    ])
    .pipe(uglify())
    .pipe(addBanner())
    .pipe(rename({
      suffix: '.min'
    }))
    .pipe(gulp.dest('./js'))
    .pipe(browsersync.stream());
}

// Watch files
function watchFiles() {
  gulp.watch("./scss/**/*", css);
  gulp.watch(["./js/**/*", "!./js/**/*.min.js"], js);
  gulp.watch("./**/*.html", browserSyncReload);
}

// Define complex tasks
const vendor = gulp.series(clean, modules);
const build = gulp.series(vendor, gulp.parallel(css, js));
const watch = gulp.series(build, gulp.parallel(watchFiles, browserSync));

// Export tasks
exports.css = css;
exports.js = js;
exports.clean = clean;
exports.vendor = vendor;
exports.build = build;
exports.watch = watch;
exports.default = build;
