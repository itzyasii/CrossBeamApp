package com.crossbeam.nativebridge

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews

class CrossBeamQuickWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, widgetIds: IntArray) {
    val views = RemoteViews(context.packageName, R.layout.crossbeam_quick_widget)
    views.setOnClickPendingIntent(R.id.crossbeam_widget_send, widgetActionPendingIntent(context, "send"))
    views.setOnClickPendingIntent(R.id.crossbeam_widget_receive, widgetActionPendingIntent(context, "receive"))
    views.setOnClickPendingIntent(R.id.crossbeam_widget_history, widgetActionPendingIntent(context, "history"))
    manager.updateAppWidget(widgetIds, views)
  }
}

internal fun widgetActionPendingIntent(context: Context, action: String): PendingIntent {
  val intent = Intent(Intent.ACTION_VIEW, Uri.parse("crossbeamapp://action/$action"))
    .setClassName(context.packageName, "com.crossbeam.app.MainActivity")
  return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_IMMUTABLE)
}
