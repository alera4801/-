package ru.volna.preview;

import static org.junit.Assert.*;
import org.junit.Test;

public class RouteProbeTest {
    @Test public void initialRoutePreservesOnlyReachableSessions(){
        assertTrue(RouteProbe.useCloudflare(false,()->true,()->true));
        assertFalse(RouteProbe.useCloudflare(false,()->true,()->false));
        assertFalse(RouteProbe.useCloudflare(true,()->true,()->true));
        assertTrue(RouteProbe.useCloudflare(true,()->false,()->true));
        assertFalse(RouteProbe.useCloudflare(true,()->false,()->false));
    }
    @Test(timeout=2000) public void blockedPrimaryDoesNotDelayBackup(){
        assertTrue(RouteProbe.useCloudflare(true,RouteProbeTest::hang,()->true));
        assertFalse(RouteProbe.useCloudflare(false,()->true,RouteProbeTest::hang));
    }
    private static boolean hang(){
        try{Thread.sleep(9000);}catch(InterruptedException ignored){}
        return false;
    }
}
