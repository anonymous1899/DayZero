package app.dayzero.focus

import android.app.AlarmManager
import android.app.AutomaticZenRule
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.service.notification.Condition

internal object FocusState {
  fun prefs(c: Context) = c.getSharedPreferences("dayzero-focus", Context.MODE_PRIVATE)
  fun manager(c: Context) = c.getSystemService(NotificationManager::class.java)
  fun alarm(c: Context) = c.getSystemService(AlarmManager::class.java)
  fun end(c: Context) = prefs(c).getLong("end", 0L)
  fun active(c: Context) = end(c) > System.currentTimeMillis()
  fun selected(c: Context): Set<String> = prefs(c).getStringSet("selected", emptySet())!!.toSet()
  fun protectedPackages(c: Context): Set<String?> {
    val home = c.packageManager.resolveActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName
    val dialer = c.getSystemService(android.telecom.TelecomManager::class.java)?.defaultDialerPackage
    return setOf(c.packageName, home, dialer, "com.android.settings", "com.android.systemui", "com.android.phone", "com.android.emergency")
  }
  fun exactAllowed(c: Context) = Build.VERSION.SDK_INT < 31 || alarm(c).canScheduleExactAlarms()
  fun condition(c: Context) = Uri.parse("condition://${c.packageName}/dayzero-focus")
  private fun pending(c: Context) = PendingIntent.getBroadcast(c, 7081,
    Intent(c, FocusEndReceiver::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

  @Synchronized fun start(c: Context, until: Long) {
    require(until > System.currentTimeMillis() && until <= System.currentTimeMillis() + 600 * 60000L) { "Choose a session of up to 600 minutes." }
    val p = prefs(c)
    val silence = p.getBoolean("silence", false)
    if (!p.getBoolean("blocking", false) && !silence) {
      stop(c)
      return
    }
    if (p.getBoolean("blocking", false)) {
      require(DayZeroFocusModule.accessibilityEnabled(c)) { "Enable DayZero focus blocker in Accessibility settings first." }
      require(selected(c).isNotEmpty()) { "Choose at least one distracting app first." }
    }
    if (silence) {
      require(manager(c).isNotificationPolicyAccessGranted) { "Allow Do Not Disturb access first." }
      require(exactAllowed(c)) { "Allow alarms and reminders so quiet mode can end on time." }
    }
    stop(c)
    try {
      check(p.edit().putLong("end", until).commit()) { "Unable to save focus settings. Free some device storage and try again." }
      if (silence) {
        // A separate rule leaves the user's other DND rules and exemptions intact.
        val rule = AutomaticZenRule("DayZero focus", ComponentName(c, FocusConditionProvider::class.java),
          condition(c), NotificationManager.INTERRUPTION_FILTER_PRIORITY, true)
        val id = manager(c).addAutomaticZenRule(rule)
        if (!p.edit().putString("rule", id).commit()) {
          manager(c).removeAutomaticZenRule(id)
          error("Unable to save quiet mode. Free some device storage and try again.")
        }
        FocusConditionProvider.publish(c)
      }
      if (exactAllowed(c)) alarm(c).setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, until, pending(c))
      else alarm(c).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, until, pending(c))
    } catch (e: Exception) {
      stop(c)
      throw e
    }
  }

  @Synchronized fun stop(c: Context) {
    val p = prefs(c)
    p.edit().putLong("end", 0L).commit()
    alarm(c).cancel(pending(c))
    val id = p.getString("rule", null)
    if (id != null) {
      try {
        manager(c).removeAutomaticZenRule(id)
        p.edit().remove("rule").commit()
      } catch (_: SecurityException) {
        // Permission was revoked. Retain the ID for cleanup if access is restored.
      }
    }
    FocusConditionProvider.publish(c)
  }
}
