package io.liriliri.aya

import android.net.LocalServerSocket
import android.util.Log
import java.util.concurrent.Executors

class Server {
    companion object {
        private const val TAG = "Aya.Server"
        private const val ROOT_UID = 0
        private const val SHELL_UID = 2000

        @JvmStatic
        fun main(args: Array<String>) {
            try {
                Server().start(args)
            } catch (e: Exception) {
                Log.e(TAG, "Fail to start server", e)
            }
        }
    }

    private val executor = Executors.newCachedThreadPool()
    fun start(args: Array<String>) {
        Log.i(TAG, "Start server")

        val server = LocalServerSocket("aya")
        Log.i(TAG, "Server started, listening on ${server.localSocketAddress}")

        while (true) {
            val socket = server.accept()
            // Only ADB (shell or root) may use the helper, not apps on the phone
            val uid = socket.peerCredentials.uid
            if (uid != SHELL_UID && uid != ROOT_UID) {
                Log.w(TAG, "Rejected client with uid $uid")
                socket.close()
                continue
            }
            val conn = Connection(socket)
            Log.i(TAG, "Client connected")
            executor.submit(conn)
        }
    }
}
