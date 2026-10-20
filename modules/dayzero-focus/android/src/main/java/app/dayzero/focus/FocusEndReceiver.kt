package app.dayzero.focus

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class FocusEndReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    // Reboot/update releases restrictions instead of resuming a stale session.
    if (intent.action == Intent.ACTION_BOOT_COMPLETED ||
        intent.action == Intent.ACTION_MY_PACKAGE_REPLACED || !FocusState.active(context)) {
      FocusState.stop(context)
    }
  }
}
