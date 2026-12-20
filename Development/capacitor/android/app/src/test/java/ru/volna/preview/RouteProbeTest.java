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
    @Test public void routeRetryPolicy(){
        assertFalse(RouteProbe.shouldTryOther(false,true,0));
        assertFalse(RouteProbe.shouldTryOther(false,false,0));
        assertTrue(RouteProbe.shouldTryOther(false,false,1));
        assertFalse(RouteProbe.shouldTryOther(false,true,1));
        assertTrue(RouteProbe.shouldTryOther(true,true,0));
    }
}
