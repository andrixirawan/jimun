package cloud.shendro.jimun.downloads

import android.content.ContentUris
import android.content.ContentValues
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.MediaStore.MediaColumns
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class JimunDownloadsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("JimunDownloads")

    Function("isAvailable") { Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q }

    AsyncFunction("save") { name: String, mimeType: String, data: ByteArray ->
      val resolver = checkNotNull(appContext.reactContext).contentResolver
      val downloads = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
      val values = ContentValues().apply {
        put(MediaColumns.DISPLAY_NAME, name)
        put(MediaColumns.MIME_TYPE, mimeType)
        put(MediaColumns.RELATIVE_PATH, relativePath)
        put(MediaColumns.IS_PENDING, 1)
      }
      val uri = checkNotNull(resolver.insert(downloads, values))
      try {
        checkNotNull(resolver.openOutputStream(uri, "w")).use { it.write(data) }
        val published = ContentValues().apply { put(MediaColumns.IS_PENDING, 0) }
        check(resolver.update(uri, published, null, null) == 1)
      } catch (error: Exception) {
        runCatching { resolver.delete(uri, null, null) }
        throw error
      }
    }

    AsyncFunction("list") {
      val context = checkNotNull(appContext.reactContext)
      val downloads = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
      val columns = arrayOf(MediaColumns._ID, MediaColumns.DISPLAY_NAME, MediaColumns.DATE_MODIFIED)
      val selection = "${MediaColumns.RELATIVE_PATH} = ? AND ${MediaColumns.OWNER_PACKAGE_NAME} = ? AND ${MediaColumns.IS_PENDING} = 0"
      val args = arrayOf(relativePath, context.packageName)
      val cursor = checkNotNull(context.contentResolver.query(downloads, columns, selection, args, null))
      cursor.use {
        buildList {
          while (it.moveToNext()) {
            add(mapOf(
              "uri" to ContentUris.withAppendedId(downloads, it.getLong(0)).toString(),
              "name" to it.getString(1),
              "modified" to it.getLong(2) * 1000
            ))
          }
        }
      }
    }

    AsyncFunction("remove") { id: Long ->
      val context = checkNotNull(appContext.reactContext)
      val uri = ContentUris.withAppendedId(MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), id)
      val selection = "${MediaColumns.RELATIVE_PATH} = ? AND ${MediaColumns.OWNER_PACKAGE_NAME} = ?"
      check(context.contentResolver.delete(uri, selection, arrayOf(relativePath, context.packageName)) == 1)
    }
  }

  private val relativePath = "${Environment.DIRECTORY_DOWNLOADS}/JIMUN/"
}
