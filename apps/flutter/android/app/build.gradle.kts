plugins {
    id("com.android.application")
    id("kotlin-android")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// A deployment's own identity, read from android/instance.properties when that
// file exists. It is not tracked here: Limen is a template, and a deployment
// adds the file in its own repository rather than editing this one, so merging
// a Limen release never conflicts with it. Absent — which is the case in Limen
// itself and in CI — every value below falls back to the neutral default.
//
// See apps/flutter/README.md and docs/INSTANCES.md.
val instance = java.util.Properties().apply {
    val file = rootProject.file("instance.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}
fun instanceProperty(key: String, fallback: String): String =
    instance.getProperty(key)?.takeIf { it.isNotBlank() } ?: fallback

android {
    namespace = "org.limen.app"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = JavaVersion.VERSION_17.toString()
    }

    defaultConfig {
        // The id the store listing is tied to. `namespace` above stays
        // org.limen.app on purpose: it names the generated R class and the
        // Kotlin package on disk, which a deployment has no reason to move.
        applicationId = instanceProperty("applicationId", "org.limen.app")
        // Read by android:label in AndroidManifest.xml.
        manifestPlaceholders["appName"] = instanceProperty("appName", "Limen")
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    buildTypes {
        release {
            // TODO: Add your own signing config for the release build.
            // Signing with the debug keys for now, so `flutter run --release` works.
            signingConfig = signingConfigs.getByName("debug")
        }
    }
}

flutter {
    source = "../.."
}
