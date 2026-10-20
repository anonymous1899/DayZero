package app.dayzero.focus

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import android.widget.Toast

class FocusAccessibilityService : AccessibilityService() {
  private var lastNotice = 0L
  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event?.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
    if (!FocusState.active(this)) {
      if (FocusState.end(this) != 0L) FocusState.stop(this)
      return
    }
    if (!FocusState.prefs(this).getBoolean("blocking", false)) return
    val opened = event.packageName?.toString() ?: return
    // Only the package ID is inspected. No event text or window content is read.
    if (opened == packageName || !FocusState.selected(this).contains(opened)) return
    // Recheck defaults in case the user changed their launcher or phone app.
    if (opened in FocusState.protectedPackages(this)) return
    if (performGlobalAction(GLOBAL_ACTION_HOME) && System.currentTimeMillis() - lastNotice > 3000) {
      lastNotice = System.currentTimeMillis()
      Toast.makeText(this, "Focus is active. Open DayZero to end your session.", Toast.LENGTH_SHORT).show()
    }
  }
  override fun onInterrupt() {}
}
