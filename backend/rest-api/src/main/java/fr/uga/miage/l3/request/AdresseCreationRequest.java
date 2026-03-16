package fr.uga.miage.l3.request;

public record AdresseCreationRequest(
        String rue,
        String ville,
        Double latitude,

        Double longitude
) {
}
