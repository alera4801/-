   @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
    if(!inChat||view.getUrl()==null||!trusted(Uri.parse(view.getUrl())))return false;
    finishPhoto(null);photoCallback=callback;
    android.content.Intent pick=new android.content.Intent(android.content.Intent.ACTION_OPEN_DOCUMENT);
    pick.addCategory(android.content.Intent.CATEGORY_OPENABLE);
    pick.setType("image/*");
    try{startActivityForResult(pick,28);}catch(android.content.ActivityNotFoundException e){finishPhoto(null);}
    return true;
   }
