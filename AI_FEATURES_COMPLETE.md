# AI feature status

The current application does not simulate AI responses or detections.

| Feature | Status |
| --- | --- |
| Nutrition lookup | Uses USDA FoodData Central when the key and matching result are available. |
| Food image identification | Groq can suggest visible food names; custom local YOLO detection, boxes, packaging labels, and review flags require an approved dataset and trained `ml/foodvision/weights/best.pt` checkpoint. |
| Recipe suggestions | Requires a configured Groq text service and actual ingredients supplied by the user. |
| Food safety | Guidance only. No model output can certify food as safe. |
| General assistant | Requires Groq and cannot confirm live platform records. |
| Voice donation parser | Requires Groq; no voice agent or extra provider has been configured. |

The current `backend/.env` contains Firebase Admin and USDA values. Groq is blank. The old server still running at `localhost:5000` predates the API version 4 changes and must be restarted before checking current provider status.
