using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
internal static class UninstallLauncher {
  [STAThread] private static void Main() {
    if (MessageBox.Show("是否卸载云会议？用户配置和录制文件将保留。", "卸载云会议",
        MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
    try {
      string system = Environment.GetFolderPath(Environment.SpecialFolder.System);
      Process.Start(new ProcessStartInfo(Path.Combine(system, "msiexec.exe"),
        "/x {ACB5ED4D-C633-49F7-9C3E-06C54D39E760}") { UseShellExecute = true, WorkingDirectory = system });
      // Exit immediately so Windows Installer can remove this executable.
    } catch (Exception) {
      MessageBox.Show("无法启动 Windows Installer，请从系统应用设置卸载云会议。",
        "卸载云会议", MessageBoxButtons.OK, MessageBoxIcon.Error);
    }
  }
}
