   public void onPermissionRequest(PermissionRequest r){
    if(!inChat||!trusted(r.getOrigin())||pending!=null){r.deny();return;}
    ArrayList<String> need=new ArrayList<>();
    for(String resource:r.getResources()){
     String permission;
     if(PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource))permission=Manifest.permission.RECORD_AUDIO;
     else if(PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource))permission=Manifest.permission.CAMERA;
     else{r.deny();return;}
     if(checkSelfPermission(permission)!=PackageManager.PERMISSION_GRANTED)need.add(permission);
    }
    if(need.isEmpty())r.grant(r.getResources());
    else{pending=r;requestPermissions(need.toArray(new String[0]),7);}
   }
