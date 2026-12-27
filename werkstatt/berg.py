import numpy as np,cv2,sys
h=np.fromfile(sys.argv[1],np.uint16).reshape(1024,1024).astype(np.float32)/65535
h=np.clip((h-np.percentile(h,.5))/(np.percentile(h,99.97)-np.percentile(h,.5)),0,1)
h=cv2.GaussianBlur(np.tile(h,(3,3)),(0,0),.8)[1024:2048,1024:2048]
h=cv2.resize(h,(768,768),interpolation=cv2.INTER_AREA)
v=(h*65535).astype(np.uint16)
cv2.imwrite(sys.argv[2],np.stack([np.zeros_like(v),v&255,v>>8],-1).astype(np.uint8),[cv2.IMWRITE_PNG_COMPRESSION,9])
if len(sys.argv)>3:
    dy,dx=np.gradient(h*130); l=(dx*-.6+dy*-.6+1)/np.sqrt(dx*dx+dy*dy+1)/1.36
    cv2.imwrite(sys.argv[3],np.hstack([np.clip(l,0,1)*255,h*255]).astype(np.uint8))
