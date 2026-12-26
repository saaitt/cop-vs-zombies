import java.util.Properties

plugins {
    id("com.android.application") version "9.5.3"
}

// The signing key lives outside the repository. Without it the release build is left unsigned.
val signing = Properties().apply {
    val file = File(System.getProperty("user.home"), ".android/dead-shift/keystore.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}

android {
    namespace = "io.github.saaitt.deadshift"
    compileSdk = 36

    defaultConfig {
        applicationId = "io.github.saaitt.deadshift"
        minSdk = 26
        targetSdk = 36
        // Raise versionCode for every release, or phones refuse the update.
        versionCode = 1
        versionName = "1.0.0"
    }
    signingConfigs {
        if (signing.isNotEmpty()) create("release") {
            storeFile = File(signing.getProperty("storeFile"))
            storePassword = signing.getProperty("password")
            keyAlias = signing.getProperty("keyAlias")
            keyPassword = signing.getProperty("password")
        }
    }
    buildTypes {
        release {
            signingConfig = signingConfigs.findByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

// The app ships the same files as the website, with the fonts included so it also works offline.
val webAssets = layout.buildDirectory.dir("web-assets")
val copyWeb = tasks.register<Sync>("copyWeb") {
    into(webAssets)
    from(rootDir.parentFile) {
        include("index.html", "style.css", "*.js")
        exclude("server.js")
        filesMatching("style.css") {
            filter { line: String ->
                line.replace(Regex("""@import url\('https://fonts\.googleapis[^']*'\)"""), "@import url('fonts.css')")
            }
        }
    }
    from("fonts")
}
android.sourceSets["main"].assets.srcDir(webAssets.get().asFile)
tasks.named("preBuild") { dependsOn(copyWeb) }
