package com.swiftlylabs.classify;

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;
import java.util.ArrayList;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AuthPlugin.class);
        registerPlugin(NotesPlugin.class);
        registerPlugin(RecordingsPlugin.class);
        registerPlugin(SubjectsPlugin.class);
        registerPlugin(MaterialsPlugin.class);
        registerPlugin(SchedulePlugin.class);
        registerPlugin(FriendsPlugin.class);
        registerPlugin(QrScannerPlugin.class);
        registerPlugin(DebugPlugin.class);
        registerPlugin(BadgePlugin.class);
        registerPlugin(PresencePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
