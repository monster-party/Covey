plugins {
    id("com.android.application")
}

android {
    namespace = "app.covey.display"
    compileSdk = 35

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        applicationId = "app.covey.display"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
    }

    val uploadStoreFile = providers.environmentVariable("COVEY_UPLOAD_STORE_FILE")
    val uploadStorePassword = providers.environmentVariable("COVEY_UPLOAD_STORE_PASSWORD")
    val uploadKeyAlias = providers.environmentVariable("COVEY_UPLOAD_KEY_ALIAS")
    val uploadKeyPassword = providers.environmentVariable("COVEY_UPLOAD_KEY_PASSWORD")

    signingConfigs {
        if (uploadStoreFile.isPresent && uploadStorePassword.isPresent &&
            uploadKeyAlias.isPresent && uploadKeyPassword.isPresent) {
            create("release") {
                storeFile = file(uploadStoreFile.get())
                storePassword = uploadStorePassword.get()
                keyAlias = uploadKeyAlias.get()
                keyPassword = uploadKeyPassword.get()
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            signingConfig = signingConfigs.findByName("release")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
}
