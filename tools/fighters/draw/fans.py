"""Spectators: python kl/fans.py -> kl/fans1.json, kl/fans2.json"""
import json
F = {
"fan01": "a tired cheerful nurse in teal scrubs, white sneakers, a badge on the chest, brown hair in a ponytail, light brown skin",
"fan02": "an old taxi driver with a grey flat cap, brown leather vest over a checked shirt, grey moustache, round belly, jeans",
"fan03": "a young office worker with a loosened red tie, rolled up white shirt sleeves, dark trousers, messy black hair, glasses",
"fan04": "a woman of about twenty-five in an oversized yellow hoodie, purple leggings, white sneakers, short pink hair, big headphones around the neck",
"fan05": "a construction worker with an orange hard hat, orange high visibility vest, blue overalls, brown work boots, thick red beard",
"fan06": "a round baker with a white hat, white apron over a blue striped shirt, flour on the sleeves, rosy cheeks, bald",
"fan07": "a punk man with a tall green mohawk, black leather jacket with studs, ripped red tartan trousers, black boots",
"fan08": "a large elegant older Black woman in a bright floral dress and a violet coat, golden earrings, curly grey hair",
"fan09": "a businesswoman in a magenta suit, white blouse, black shoes, straight long black hair",
"fan10": "a tall skinny bicycle messenger with a turquoise helmet, orange jersey, black leggings, dark skin, big smile",
}
B = "/work/"
J = [dict(out=f"{B}kl/o/{i}_f.png", w=576, h=832, seed=7, prompt=f"Finished 3D character model for a high-end stylized fighting video game, a spectator: {d}. Full body from head to shoes, front view, standing straight in an A-pose with both arms held away from the body, legs slightly apart, open relaxed hands, happy excited face. Sculpted 3D render with rich hand-painted textures, clean simple shapes. No black outlines, soft even studio light, plain light grey background, nothing else in the picture.") for i, d in F.items()]
json.dump(J[:5], open(B + "kl/fans1.json", "w")); json.dump(J[5:], open(B + "kl/fans2.json", "w")); print(len(J))
