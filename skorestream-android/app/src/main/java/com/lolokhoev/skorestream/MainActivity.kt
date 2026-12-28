package com.lolokhoev.skorestream

import android.Manifest
import android.app.Activity
import android.content.pm.PackageManager
import android.os.Bundle
import android.text.Editable
import android.text.TextWatcher
import android.view.LayoutInflater
import android.view.View
import android.text.method.HideReturnsTransformationMethod
import android.text.method.PasswordTransformationMethod
import android.view.SurfaceHolder
import android.view.SurfaceView
import android.view.WindowManager
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import com.pedro.common.ConnectChecker
import com.pedro.common.StreamingStatsReport
import com.pedro.encoder.input.sources.video.Camera2Source
import com.pedro.encoder.input.gl.render.filters.ViewFilterRender
import com.pedro.library.generic.GenericStream
import android.util.Base64
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class MainActivity : Activity(), ConnectChecker, SurfaceHolder.Callback {

    companion object {
        private const val REQUEST_MEDIA_PERMISSIONS = 401
        private const val KEY_ALIAS = "skorestream_rtmp_v1"
        private const val PREFS_NAME = "skorestream_secure_stream"
        private const val VIDEO_WIDTH = 1280
        private const val VIDEO_HEIGHT = 720
        private const val VIDEO_BITRATE = 3_500_000
        private const val AUDIO_BITRATE = 128_000
        private const val AUDIO_SAMPLE_RATE = 44_100
    }

    private lateinit var stream: GenericStream
    private lateinit var surfaceView: SurfaceView
    private lateinit var serverInput: EditText
    private lateinit var keyInput: EditText
    private lateinit var showKey: CheckBox
    private lateinit var streamButton: Button
    private lateinit var statusText: TextView
    private lateinit var bitrateText: TextView
    private lateinit var leagueInput: EditText
    private lateinit var homeTeamInput: EditText
    private lateinit var awayTeamInput: EditText
    private lateinit var homeScoreValue: TextView
    private lateinit var awayScoreValue: TextView
    private var scorebugView: View? = null
    private var homeScore = 0
    private var awayScore = 0

    private var surfaceReady = false
    private var previewStarted = false
    private var encoderPrepared = false
    private var userRequestedStop = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        setContentView(R.layout.activity_main)

        surfaceView = findViewById(R.id.previewSurface)
        serverInput = findViewById(R.id.serverInput)
        keyInput = findViewById(R.id.keyInput)
        showKey = findViewById(R.id.showKey)
        streamButton = findViewById(R.id.streamButton)
        statusText = findViewById(R.id.statusText)
        bitrateText = findViewById(R.id.bitrateText)
        leagueInput = findViewById(R.id.leagueInput)
        homeTeamInput = findViewById(R.id.homeTeamInput)
        awayTeamInput = findViewById(R.id.awayTeamInput)
        homeScoreValue = findViewById(R.id.homeScoreValue)
        awayScoreValue = findViewById(R.id.awayScoreValue)

        stream = GenericStream(this, this)
        surfaceView.holder.addCallback(this)

        loadEncryptedSettings()
        showKey.setOnCheckedChangeListener { _, checked ->
            val cursor = keyInput.selectionStart.coerceAtLeast(0)
            keyInput.transformationMethod = if (checked) {
                HideReturnsTransformationMethod.getInstance()
            } else {
                PasswordTransformationMethod.getInstance()
            }
            keyInput.setSelection(cursor.coerceAtMost(keyInput.text.length))
        }

        streamButton.setOnClickListener {
            if (stream.isStreaming) stopStreamByUser() else startStreamByUser()
        }
        findViewById<Button>(R.id.switchCameraButton).setOnClickListener {
            switchCamera()
        }
        findViewById<Button>(R.id.homeScoreDown).setOnClickListener {
            homeScore = (homeScore - 1).coerceAtLeast(0)
            updateScorebug()
        }
        findViewById<Button>(R.id.homeScoreUp).setOnClickListener {
            homeScore += 1
            updateScorebug()
        }
        findViewById<Button>(R.id.awayScoreDown).setOnClickListener {
            awayScore = (awayScore - 1).coerceAtLeast(0)
            updateScorebug()
        }
        findViewById<Button>(R.id.awayScoreUp).setOnClickListener {
            awayScore += 1
            updateScorebug()
        }
        listOf(leagueInput, homeTeamInput, awayTeamInput).forEach { input ->
            input.addTextChangedListener(object : TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                    updateScorebug()
                }
                override fun afterTextChanged(s: Editable?) = Unit
            })
        }
        updateScorebug()

        updateStatus("ОЖИДАНИЕ КАМЕРЫ", "#A8C2D8")
        ensureMediaPermissions()
    }

    private fun hasMediaPermissions(): Boolean {
        val cameraGranted = checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
        val audioGranted = checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        return cameraGranted && audioGranted
    }

    private fun ensureMediaPermissions() {
        if (hasMediaPermissions()) {
            startCameraPreviewIfReady()
        } else {
            requestPermissions(
                arrayOf(Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO),
                REQUEST_MEDIA_PERMISSIONS
            )
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != REQUEST_MEDIA_PERMISSIONS) return
        if (hasMediaPermissions()) {
            startCameraPreviewIfReady()
        } else {
            updateStatus("НУЖЕН ДОСТУП К КАМЕРЕ И МИКРОФОНУ", "#FF8795")
            toast("Разреши камеру и микрофон для трансляции.")
        }
    }

    override fun surfaceCreated(holder: SurfaceHolder) {
        surfaceReady = true
        startCameraPreviewIfReady()
    }

    override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
        // RootEncoder follows the preview surface while keeping a 16:9 encoder output.
    }

    override fun surfaceDestroyed(holder: SurfaceHolder) {
        surfaceReady = false
        if (previewStarted && !stream.isStreaming) {
            try {
                stream.stopPreview()
            } catch (_: Exception) {
                // Activity teardown can race with the surface lifecycle.
            }
            previewStarted = false
        }
    }

    private fun startCameraPreviewIfReady() {
        if (!surfaceReady || !hasMediaPermissions() || previewStarted) return
        try {
            if (!prepareEncoders()) return
            stream.startPreview(surfaceView)
            previewStarted = true
            updateStatus("КАМЕРА ГОТОВА · STANDBY", "#4CE0CA")
        } catch (error: Exception) {
            updateStatus("НЕ УДАЛОСЬ ОТКРЫТЬ КАМЕРУ", "#FF8795")
            toast("Ошибка камеры: " + (error.localizedMessage ?: "неизвестная ошибка"))
        }
    }

    private fun prepareEncoders(): Boolean {
        if (encoderPrepared) return true
        val prepared = try {
            val videoReady = stream.prepareVideo(
                VIDEO_WIDTH,
                VIDEO_HEIGHT,
                VIDEO_BITRATE,
                rotation = 0
            )
            val audioReady = stream.prepareAudio(
                AUDIO_SAMPLE_RATE,
                true,
                AUDIO_BITRATE
            )
            videoReady && audioReady
        } catch (error: Exception) {
            updateStatus("ОШИБКА ПОДГОТОВКИ КОДЕКА", "#FF8795")
            toast("Подготовка видео/аудио не удалась: " + (error.localizedMessage ?: "ошибка кодека"))
            false
        }
        if (!prepared) {
            updateStatus("УСТРОЙСТВО НЕ ПОДГОТОВИЛО КОДИРОВАНИЕ", "#FF8795")
            toast("Не удалось подготовить 720p/30 FPS на этом устройстве.")
            return false
        }
        encoderPrepared = true
        attachScorebugOverlay()
        return true
    }

    private fun attachScorebugOverlay() {
        try {
            val overlay = LayoutInflater.from(this).inflate(R.layout.overlay_scorebug, null, false)
            overlay.measure(
                View.MeasureSpec.makeMeasureSpec(VIDEO_WIDTH, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(VIDEO_HEIGHT, View.MeasureSpec.EXACTLY)
            )
            overlay.layout(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT)
            val filter = ViewFilterRender().apply {
                view = overlay
            }
            stream.getGlInterface().setFilter(filter)
            scorebugView = overlay
            updateScorebug()
        } catch (_: Exception) {
            // The camera stream can still run if the optional score overlay cannot be attached.
            toast("Графику счёта не удалось добавить в видеопоток.")
        }
    }

    private fun updateScorebug() {
        homeScoreValue.text = homeScore.toString()
        awayScoreValue.text = awayScore.toString()
        val overlay = scorebugView ?: return
        overlay.findViewById<TextView>(R.id.overlayLeagueText).text =
            leagueInput.text.toString().trim().ifBlank { "MATCH LIVE" }.uppercase()
        overlay.findViewById<TextView>(R.id.overlayHomeText).text =
            homeTeamInput.text.toString().trim().ifBlank { "ХОЗЯЕВА" }.uppercase()
        overlay.findViewById<TextView>(R.id.overlayAwayText).text =
            awayTeamInput.text.toString().trim().ifBlank { "ГОСТИ" }.uppercase()
        overlay.findViewById<TextView>(R.id.overlayScoreText).text = "$homeScore : $awayScore"
        overlay.invalidate()
    }

    private fun startStreamByUser() {
        if (!hasMediaPermissions()) {
            ensureMediaPermissions()
            return
        }
        val server = serverInput.text.toString().trim().trimEnd('/')
        val key = keyInput.text.toString().trim().trimStart('/')

        if (!(server.startsWith("rtmp://") || server.startsWith("rtmps://"))) {
            serverInput.error = "Нужен адрес rtmp:// или rtmps://"
            return
        }
        if (key.isBlank()) {
            keyInput.error = "Вставь ключ потока из VK Видео"
            return
        }

        val publishUrl = "$server/$key"
        if (!saveEncryptedSettings()) {
            toast("Не удалось безопасно сохранить настройки. Проверь ввод и попробуй снова.")
            return
        }

        userRequestedStop = false
        if (!encoderPrepared) {
            updateStatus("КОДЕК НЕ ГОТОВ", "#FF8795")
            toast("Сначала дождись готовности камеры.")
            return
        }

        streamButton.text = "ОСТАНОВИТЬ ЭФИР"
        updateStatus("ПОДКЛЮЧЕНИЕ К VK VIDEO…", "#FFCF61")
        try {
            // Never log or display the RTMP publish URL because it contains the private stream key.
            stream.startStream(publishUrl)
        } catch (error: Exception) {
            streamButton.text = "НАЧАТЬ ЭФИР"
            updateStatus("ОШИБКА ЗАПУСКА", "#FF8795")
            toast("Не удалось запустить RTMP: " + (error.localizedMessage ?: "ошибка"))
        }
    }

    private fun stopStreamByUser() {
        userRequestedStop = true
        try {
            if (stream.isStreaming) stream.stopStream()
        } catch (_: Exception) {
            // Keep the UI recoverable if the native stream is already disconnected.
        }
        streamButton.text = "НАЧАТЬ ЭФИР"
        updateStatus("ЭФИР ОСТАНОВЛЕН", "#A8C2D8")
    }

    private fun switchCamera() {
        if (!hasMediaPermissions()) {
            ensureMediaPermissions()
            return
        }
        try {
            val source = stream.videoSource
            if (source is Camera2Source) {
                source.switchCamera()
            } else {
                toast("Текущий источник камеры не поддерживает переключение.")
            }
        } catch (error: Exception) {
            toast("Не удалось сменить камеру: " + (error.localizedMessage ?: "ошибка"))
        }
    }

    private fun updateStatus(message: String, color: String) {
        runOnUiThread {
            statusText.text = "● $message"
            try {
                statusText.setTextColor(android.graphics.Color.parseColor(color))
            } catch (_: IllegalArgumentException) {
                statusText.setTextColor(android.graphics.Color.WHITE)
            }
        }
    }

    private fun toast(message: String) {
        runOnUiThread { Toast.makeText(this, message, Toast.LENGTH_LONG).show() }
    }

    private fun loadEncryptedSettings() {
        val prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
        try {
            prefs.getString("server_cipher", null)?.let { serverInput.setText(decrypt(it)) }
            prefs.getString("key_cipher", null)?.let { keyInput.setText(decrypt(it)) }
        } catch (_: Exception) {
            prefs.edit().clear().apply()
            updateStatus("ЗАЩИЩЁННЫЕ ДАННЫЕ СБРОШЕНЫ", "#FFCF61")
        }
    }

    private fun saveEncryptedSettings(): Boolean {
        return try {
            val serverCipher = encrypt(serverInput.text.toString().trim())
            val keyCipher = encrypt(keyInput.text.toString().trim())
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit()
                .putString("server_cipher", serverCipher)
                .putString("key_cipher", keyCipher)
                .apply()
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun getOrCreateSecretKey(): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = keyStore.getKey(KEY_ALIAS, null) as? SecretKey
        if (existing != null) return existing

        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build()
        )
        return generator.generateKey()
    }

    private fun encrypt(value: String): String {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateSecretKey())
        val encrypted = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
        val packed = cipher.iv + encrypted
        return Base64.encodeToString(packed, Base64.NO_WRAP)
    }

    private fun decrypt(value: String): String {
        val packed = Base64.decode(value, Base64.NO_WRAP)
        require(packed.size > 12) { "Invalid encrypted value" }
        val iv = packed.copyOfRange(0, 12)
        val ciphertext = packed.copyOfRange(12, packed.size)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(
            Cipher.DECRYPT_MODE,
            getOrCreateSecretKey(),
            GCMParameterSpec(128, iv)
        )
        return String(cipher.doFinal(ciphertext), Charsets.UTF_8)
    }

    override fun onConnectionStarted(url: String) {
        // The URL contains the private stream key; do not log it.
        updateStatus("СОЕДИНЕНИЕ С СЕРВЕРОМ…", "#FFCF61")
    }

    override fun onConnectionSuccess() {
        updateStatus("LIVE · RTMP ПОДКЛЮЧЁН", "#4CE0CA")
        runOnUiThread { streamButton.text = "ОСТАНОВИТЬ ЭФИР" }
    }

    override fun onConnectionFailed(reason: String) {
        val retrying = try {
            stream.getStreamClient().reTry(5_000, reason, null)
        } catch (_: Exception) {
            false
        }
        if (retrying) {
            updateStatus("СВЯЗЬ ПОТЕРЯНА · ПОВТОР ПОДКЛЮЧЕНИЯ", "#FFCF61")
        } else {
            try { stream.stopStream() } catch (_: Exception) { }
            updateStatus("ОШИБКА RTMP · ПРОВЕРЬ АДРЕС И КЛЮЧ", "#FF8795")
            runOnUiThread { streamButton.text = "НАЧАТЬ ЭФИР" }
        }
    }

    override fun onDisconnect() {
        updateStatus(
            if (userRequestedStop) "ЭФИР ОСТАНОВЛЕН" else "СОЕДИНЕНИЕ ЗАКРЫТО",
            "#A8C2D8"
        )
        runOnUiThread { streamButton.text = "НАЧАТЬ ЭФИР" }
    }

    override fun onAuthError() {
        try { stream.stopStream() } catch (_: Exception) { }
        updateStatus("ОШИБКА АВТОРИЗАЦИИ RTMP", "#FF8795")
        runOnUiThread { streamButton.text = "НАЧАТЬ ЭФИР" }
    }

    override fun onAuthSuccess() {
        updateStatus("RTMP АВТОРИЗАЦИЯ УСПЕШНА", "#4CE0CA")
    }

    override fun onStreamingStats(report: StreamingStatsReport) {
        val mbps = report.smoothedBitrate / 1_000_000.0
        val network = report.throughput.name.lowercase()
        runOnUiThread {
            bitrateText.text = String.format(
                java.util.Locale.US,
                "720p · 30 FPS · %.2f Mbps · %s",
                mbps,
                network
            )
        }
    }

    override fun onDestroy() {
        try {
            if (stream.isStreaming) stream.stopStream()
            if (stream.isOnPreview) stream.stopPreview()
            stream.release()
        } catch (_: Exception) {
            // Activity is being destroyed; release what the encoder still owns.
        }
        super.onDestroy()
    }
}
