import torch
import torchvision
import cv2
import numpy as np
import pandas as pd
import matplotlib
import sklearn

print("Environment Verification")
print("-------------------------")
print("PyTorch:", torch.__version__)
print("Torchvision:", torchvision.__version__)
print("OpenCV:", cv2.__version__)
print("NumPy:", np.__version__)
print("Pandas:", pd.__version__)
print("Matplotlib:", matplotlib.__version__)
print("Scikit-learn:", sklearn.__version__)

print("\nCUDA Available:", torch.cuda.is_available())
if torch.cuda.is_available():
    print("GPU:", torch.cuda.get_device_name(0))
else:
    print("Running on CPU (no CUDA)")

print("MPS Available:", torch.backends.mps.is_available())
