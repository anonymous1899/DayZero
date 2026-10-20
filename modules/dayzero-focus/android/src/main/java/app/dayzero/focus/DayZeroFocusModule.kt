package app.dayzero.focus

import android.accessibilityservice.AccessibilityServiceInfo
import android.app.AlertDialog
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import android.view.accessibility.AccessibilityManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.functions.Queues

class DayZeroFocusModule : Module() {
  private val context get() = requireNotNull(appContext.reactContext)
  override fun definition() = ModuleDefinition {
    Name("DayZeroFocus")
    Function("status") {
      val c = context
      if (FocusState.end(c) != 0L && !FocusState.active(c)) FocusState.stop(c)
      val p = FocusState.prefs(c)
      mapOf("blocking" to p.getBoolean("blocking", false), "silence" to p.getBoolean("silence", false),
        "selectedCount" to FocusState.selected(c).size, "accessibility" to accessibilityEnabled(c),
        "dnd" to FocusState.manager(c).isNotificationPolicyAccessGranted,
        "exactAlarm" to FocusState.exactAllowed(c), "end" to FocusState.end(c))
    }
    Function("configure") { blocking: Boolean, silence: Boolean ->
      FocusState.stop(context)
      FocusState.prefs(context).edit().putBoolean("blocking", blocking).putBoolean("silence", silence).commit()
    }
    Function("start") { end: Double -> FocusState.start(context, end.toLong()) }
    Function("stop") { FocusState.stop(context) }
    Function("clear") {
      FocusState.stop(context)
      FocusState.prefs(context).edit().remove("selected").putBoolean("blocking", false).putBoolean("silence", false).commit()
    }
    Function("openPermission") { permission: String ->
      val intent = when (permission) {
        "accessibility" -> Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
        "dnd" -> Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)
        "alarm" -> if (android.os.Build.VERSION.SDK_INT >= 31)
          Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}"))
          else Intent(Settings.ACTION_SETTINGS)
        else -> throw IllegalArgumentException("Unknown permission")
      }
      context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
    AsyncFunction("chooseApps") {
      val activity = requireNotNull(appContext.currentActivity) { "Open DayZero first." }
      val c = context
      require(!FocusState.active(c)) { "End focus before changing selected apps." }
      val pm = c.packageManager
      val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
      // Exclude Home, Settings, the default dialer, system phone UI, and DayZero.
      val excluded = FocusState.protectedPackages(c)
      val apps = pm.queryIntentActivities(launcher, 0).filter { it.activityInfo.packageName !in excluded }
        .distinctBy { it.activityInfo.packageName }.sortedBy { it.loadLabel(pm).toString().lowercase() }
      val chosen = FocusState.selected(c).intersect(apps.map { it.activityInfo.packageName }.toSet()).toMutableSet()
      AlertDialog.Builder(activity).setTitle("Apps to pause during focus")
        .setMultiChoiceItems(apps.map { it.loadLabel(pm).toString() }.toTypedArray(),
          apps.map { chosen.contains(it.activityInfo.packageName) }.toBooleanArray()) { _, index, checked ->
          val name = apps[index].activityInfo.packageName
          if (checked) chosen.add(name) else chosen.remove(name)
        }
        .setPositiveButton("Save") { _, _ -> FocusState.prefs(c).edit().putStringSet("selected", chosen).commit() }
        .setNegativeButton("Cancel", null).show()
      Unit
    }.runOnQueue(Queues.MAIN)
  }
  companion object {
    fun accessibilityEnabled(c: Context): Boolean {
      val manager = c.getSystemService(AccessibilityManager::class.java)
      return manager.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK).any {
        ComponentName(it.resolveInfo.serviceInfo.packageName, it.resolveInfo.serviceInfo.name) == ComponentName(c, FocusAccessibilityService::class.java)
      }
    }
  }
}
