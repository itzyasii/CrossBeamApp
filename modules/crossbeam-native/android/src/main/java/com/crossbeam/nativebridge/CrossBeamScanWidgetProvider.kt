package com.crossbeam.nativebridge

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews

class CrossBeamScanWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, widgetIds: IntArray) {
    val views = RemoteViews(context.packageName, R.layout.crossbeam_scan_widget)
    views.setOnClickPendingIntent(R.id.crossbeam_widget_scan, widgetActionPendingIntent(context, "scan"))
    manager.updateAppWidget(widgetIds, views)
  }
}
