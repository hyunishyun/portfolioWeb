import numpy as np,sys
from PIL import Image
d='media/breakable/touch-lab/'; import os; os.makedirs(d,exist_ok=True)
A=np.load(sys.argv[1]+'.npy').astype(np.float32); A[0]=np.sqrt(np.clip(A[0]/6,0,1))
for q,n in enumerate(['fire','shape','cover']): Image.fromarray((np.clip(A[q],0,1)*255+.5).astype(np.uint8)).save(d+f'boom-{sys.argv[2]}-{n}.webp',quality=82,method=6)
