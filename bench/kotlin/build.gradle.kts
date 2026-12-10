plugins {
    kotlin("multiplatform") version "2.4.21"
}

repositories {
    mavenCentral()
}

kotlin {
    wasmJs {
        browser()
        binaries.executable()
    }
}
