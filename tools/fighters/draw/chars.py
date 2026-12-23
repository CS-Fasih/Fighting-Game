import json, sys
C = {
"joule": ("woman", "real cloth folds and seams on the teal work jacket with silver reflective chest stripes, orange tank top, grey cargo trousers with knee pads, leather tool belt with pouches, chunky orange work boots, thick glossy orange bob hair made of sculpted strands, warm brown skin, strong determined face"),
"broth": ("huge heavy ramen chef", "sleeveless white chef jacket with red trim and black buttons stretched over a big round belly, red sash belt, baggy black trousers, heavy black boots, red headband, black topknot, big black curled moustache, cheerful broad face with a wide grin, thick powerful arms with red chili pepper tattoos"),
"terminus": ("tall heavy older woman, a tram driver", "navy blue double-breasted uniform jacket with brass buttons and red-gold shoulder boards, navy trousers with a red side stripe, white gloves, polished black boots, navy peaked cap with a gold badge, silver hair in a low bun, rosy cheeks, dark red lipstick, stern confident smile, massive strong build"),
"stat": ("young Black man, a paramedic", "neon yellow and navy paramedic jacket with silver reflective bands and a white heartbeat line on the chest, high collar, olive cargo trousers, blue rubber gloves, white and lime running shoes, short curly black hair, sharp jaw, focused heroic face, athletic build"),
"suds": ("thin wiry old man, a cleaner", "red and white striped long-sleeved shirt with pushed-up sleeves, blue denim dungarees with metal buckles, long yellow rubber gloves, tall green rubber boots, bald sun-tanned head with white hair at the sides, big ears, bushy white moustache, cheeky toothy grin, deep wrinkles"),
"velvet": ("gigantic wide-shouldered bouncer", "burgundy velvet tuxedo jacket with black satin lapels, black turtleneck, thick gold chain, black dress trousers, shiny black dress shoes, black hair in a tight man bun, short black beard, calm intimidating face, enormous neck and shoulders"),
"sameday": ("young athletic woman, a courier", "turquoise and hot pink windbreaker jacket, black cycling shorts, hot pink socks, white running shoes, white baseball cap worn backwards, big curly dark brown hair with hot pink tips, brown skin, bright confident grin, sporty legs"),
"lullaby": ("young woman, a night club DJ", "black and purple satin bomber jacket, white crop top, pleated purple shorts, black tights, chunky white platform sneakers, lilac bob hair with a straight fringe, sleepy half-closed eyes, pale skin, cool bored face"),
"brine": ("burly broad fisherman", "cream cable-knit sweater with pushed-up sleeves, bright yellow waterproof dungarees with metal buckles, tall dark green rubber boots, dark blue knitted beanie, thick bushy ginger beard, forearms covered in sea tattoos, fierce grin, barrel chest"),
"latch": ("slim cunning man, a locksmith", "mustard yellow waistcoat, white shirt with rolled sleeves, dark green tie, dark green trousers, brown leather belt hung with many brass keys, black fingerless gloves, brown leather dress shoes, slicked-back black hair, thin goatee, sly smirk, raised eyebrow"),
"bramble": ("strong Black woman, a florist", "green buttoned waistcoat over a pink top, olive trousers with brown leather knee patches, brown lace-up boots, big round natural afro hair with pink roses in it, brown leather gardening bracers on the wrists, muscular bare arms, serene proud face"),
"dirtnap": ("pale young goth woman, a grave digger", "cropped black hoodie with a white ribcage print, dark red leather belt, ripped charcoal jeans, heavy black lace-up boots, black fingerless gloves, straight black bob hair with a fringe, dark eye shadow, black lipstick, bored deadpan face"),
"curfew": ("tall sinister old gentleman with pale blue-grey skin", "navy pinstripe three-piece suit, white shirt, gold tie, gold pocket watch chain, black polished shoes, slicked-back silver hair, small round black sunglasses, wide menacing grin with white teeth, gaunt cheeks, long limbs"),
}
FACE = {
"joule": "a woman with warm brown skin, a thick glossy orange bob haircut made of sculpted strands, orange eyebrows, brown eyes, full lips",
"broth": "a big round-faced man with a red cloth headband, black hair tied in a topknot, thick black eyebrows, a big curled black moustache, rosy cheeks, double chin",
"terminus": "an older woman with a navy blue peaked tram driver cap with a gold badge, silver hair in a low bun, round cheeks, dark red lipstick, blue eyes, wrinkles",
"stat": "a young Black man with short curly black hair, sharp jaw, strong eyebrows, brown eyes",
"suds": "a thin old man, bald sun-tanned head with white hair at the sides, big ears, bushy white moustache, bushy white eyebrows, deep wrinkles",
"velvet": "a big man with a very thick neck, black hair tied back in a tight man bun, short trimmed black beard, heavy eyebrows, dark eyes",
"sameday": "a woman in her late twenties with an adult face, defined cheekbones and jaw, smooth brown skin, a white baseball cap worn backwards, big curly dark brown hair with hot pink tips, brown eyes, freckles",
"lullaby": "a grown woman of about thirty-two with pale skin, strong cheekbones and mature adult features, a lilac purple bob haircut with a straight fringe, violet eyes, dark lipstick",
"brine": "a burly man with a dark blue knitted beanie, a thick bushy ginger beard and moustache, ginger eyebrows, green eyes, smooth healthy tanned skin with soft rosy cheeks, broad nose, friendly face without any scars, cuts or scratches",
"latch": "a slim man with slicked-back black hair, thin black goatee and moustache, narrow face, sharp cheekbones, thin eyebrows, hazel eyes",
"bramble": "a Black woman with a big round natural afro with pink roses in it, high cheekbones, brown eyes, full lips",
"dirtnap": "a woman of about thirty with an adult face, strong cheekbones and jaw, smooth pale skin, goth style, a straight black bob haircut with a fringe, black eyeliner and dark eye shadow, black lipstick, grey eyes",
"curfew": "a gaunt old gentleman with pale blue-grey skin, slicked-back silver hair, small round black sunglasses, hollow cheeks, thin lips, pointed chin",
}
STYLE = "No black outlines, soft even studio light, plain light grey background, nothing else in the picture."
def front(i): w, d = C[i]; return f"Finished 3D character model of this exact {w} for a high-end stylized fighting video game, full body from head to shoes, front view, standing straight in an A-pose with both arms held away from the body, legs apart, closed fists. Sculpted 3D render with rich hand-painted textures: {d}. Same outfit, same colours, same body shape and proportions. {STYLE}"
def back(i): w, d = C[i]; return f"Back view of the 3D character model from image 1, seen exactly from behind, same A-pose with both arms held away from the body, legs apart, closed fists, face not visible. The back of the outfit looks like image 2. Same {w}, same sculpted 3D render style, same materials, same colours, same height in the frame. {STYLE}"
def head(i): return f"The head and neck of this character as a finished 3D game character head model, straight front view, the head fills the whole picture from the top of the hair to the bottom of the neck, the neck ends in a clean flat cut. {FACE[i][0].upper() + FACE[i][1:]}. Calm neutral expression, mouth closed, eyes open looking straight at the camera. High-end stylized fighting video game quality, extremely detailed sculpted skin, eyes and hair, rich hand-painted textures. Only the head and neck, no shoulders, no clothes, no body. {STYLE}"
if __name__ == "__main__":
    B = "/work/"; kind, ids = sys.argv[1], sys.argv[2:] or list(C)
    J = []
    for i in ids:
        if kind == "front": J.append(dict(out=f"{B}kl/o/{i}_f.png", w=768, h=1024, seed=3, refs=[f"{B}t2/in/{i}_f_flat.png"], prompt=front(i)))
        if kind == "back": J.append(dict(out=f"{B}kl/o/{i}_b.png", w=768, h=1024, seed=3, refs=[f"{B}kl/o/{i}_f.png", f"{B}t2/in/{i}_b_flat.png"], prompt=back(i)))
        if kind == "head": J.append(dict(out=f"{B}kl/o/{i}_h.png", w=768, h=768, seed=5, refs=[f"{B}kl/o/{i}_hc.png"], prompt=head(i)))
    json.dump(J, open(f"{B}kl/{kind}.json", "w")); print(len(J), "jobs")
