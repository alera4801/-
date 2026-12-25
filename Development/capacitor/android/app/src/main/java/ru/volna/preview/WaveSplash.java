package ru.volna.preview;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.*;
import android.view.View;
import androidx.core.graphics.PathParser;

final class WaveSplash extends View {
    private final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path wave=new Path();
    private final Path logo=PathParser.createPathFromPathData("M23 118C11 106 5 90 5 72C5 37 32 9 68 9C99 9 119 31 119 57C119 75 107 88 90 88C103 80 106 67 100 56C94 43 79 38 66 43C48 50 39 70 46 88C50 99 59 107 72 112C53 108 37 110 23 118ZM124 77C118 99 100 110 82 106C64 102 53 89 53 75C53 63 62 53 75 53C86 53 94 61 94 70C94 78 89 82 84 81C80 81 77 78 78 74C79 71 82 70 85 71C83 65 73 66 71 74C68 85 80 94 94 94C105 94 116 88 124 77Z");
    private final float dp=getResources().getDisplayMetrics().density;
    private final boolean moving=ValueAnimator.areAnimatorsEnabled();
    private final Shader[] water=new Shader[3];
    private Shader sky;
    private final int[] colors={0xff15687e,0xff1397a6,0xff2bd7c5};
    WaveSplash(Context context){
        super(context);
        setBackgroundColor(0xff061924);
        setContentDescription("Волна. Подключение");
        p.setTextAlign(Paint.Align.CENTER);
        p.setTypeface(Typeface.create("sans-serif",Typeface.BOLD));
    }
    @Override protected void onSizeChanged(int w,int h,int oldW,int oldH){
        if(w*h==0)return;
        sky=new RadialGradient(w*.5f,h*.48f,Math.max(w,h)*.68f,0xff104854,0xff04111f,Shader.TileMode.CLAMP);
        for(int i=0;i<3;i++)water[i]=new LinearGradient(0,h*(.58f+i*.045f),0,h*.99f,colors[i],0xff061827,Shader.TileMode.CLAMP);
    }
    @Override protected void onDraw(Canvas c){
        float w=getWidth(),h=getHeight(),t=moving?(android.os.SystemClock.uptimeMillis()%120000)*.001f:0;
        p.setShader(sky);c.drawRect(0,0,w,h,p);p.setShader(null);
        float unit=Math.min(dp,Math.min(w/310,h/480));
        for(int i=0;i<19;i++){
            float y=h*(.68f-((i*.137f+t*(.04f+i%3*.01f))% .65f));
            float x=w*((i*.618f+.13f)%1)+unit*9*(float)Math.sin(t+i);
            p.setColor(0x536cf6ed);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(unit);
            c.drawCircle(x,y,(2+i%4)*unit,p);
        }
        p.setStyle(Paint.Style.FILL);
        float s=unit*.69f;
        c.save();c.translate(w/2-64*s,h*.365f-64*s+unit*4*(float)Math.sin(t*Math.PI/2));c.scale(s,s);
        p.setColor(0xff63f6e2);c.drawPath(logo,p);c.restore();
        p.setTextSize(34*unit);p.setColor(0xfff1ffff);c.drawText("Волна",w/2,h*.365f+84*unit,p);
        for(int i=0;i<3;i++){
            wave.reset();
            for(int j=0;j<=96;j++){
                float u=j/96f;
                double a=(u*(1+i*.12)+t*(i==1?-.2:.125)+i*.33)*2*Math.PI;
                float y=h*(.62f+i*.045f)+(float)(Math.sin(a)*.042+Math.cos(2*a+.7)*.011)*h;
                if(j==0)wave.moveTo(0,y);else wave.lineTo(w*u,y);
            }
            wave.lineTo(w,h);wave.lineTo(0,h);wave.close();
            p.setShader(water[i]);c.drawPath(wave,p);p.setShader(null);
            p.setColor(0x638dffef);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(unit);c.drawPath(wave,p);p.setStyle(Paint.Style.FILL);
        }
        if(moving&&isShown())postInvalidateOnAnimation();
    }
}
