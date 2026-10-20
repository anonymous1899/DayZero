package app.dayzero.focus

import android.content.Context
import android.net.Uri
import android.service.notification.Condition
import android.service.notification.ConditionProviderService
import android.os.Handler
import android.os.Looper

class FocusConditionProvider : ConditionProviderService() {
  private val handler = Handler(Looper.getMainLooper())
  private val finish = object : Runnable {
    override fun run() {
      if (FocusState.active(this@FocusConditionProvider)) {
        handler.postDelayed(this, FocusState.end(this@FocusConditionProvider) - System.currentTimeMillis())
      } else FocusState.stop(this@FocusConditionProvider)
    }
  }
  override fun onConnected() { instance = this; publish(this) }
  override fun onSubscribe(conditionId: Uri) {
    if (conditionId == FocusState.condition(this)) {
      publish(this)
      handler.removeCallbacks(finish)
      if (FocusState.active(this)) handler.postDelayed(finish, FocusState.end(this) - System.currentTimeMillis())
    }
  }
  override fun onUnsubscribe(conditionId: Uri) { handler.removeCallbacks(finish) }
  override fun onDestroy() {
    handler.removeCallbacks(finish)
    instance = null
    super.onDestroy()
  }
  companion object {
    private var instance: FocusConditionProvider? = null
    fun publish(c: Context) {
      instance?.notifyCondition(Condition(FocusState.condition(c), "DayZero focus",
        if (FocusState.active(c)) Condition.STATE_TRUE else Condition.STATE_FALSE))
    }
  }
}
