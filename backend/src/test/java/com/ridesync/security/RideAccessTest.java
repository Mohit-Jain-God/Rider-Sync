package com.ridesync.security;

import com.ridesync.domain.ride.entity.RideMember;
import com.ridesync.domain.ride.repository.RideMemberRepository;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import java.util.Optional;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class RideAccessTest {
    @Test void deniesAnonymousNonMembersAndInactiveMembers() {
        RideMemberRepository repository = mock(RideMemberRepository.class);
        RideAccess access = new RideAccess(repository);
        UUID ride = UUID.randomUUID(), user = UUID.randomUUID();
        assertThrows(AccessDeniedException.class, () -> access.requireMember(ride.toString(), null));
        when(repository.findByRideIdAndUserId(ride, user)).thenReturn(Optional.empty());
        assertThrows(AccessDeniedException.class, () -> access.requireMember(ride.toString(), user::toString));
        RideMember member = RideMember.builder().rideId(ride).userId(user).isActive(false).build();
        when(repository.findByRideIdAndUserId(ride, user)).thenReturn(Optional.of(member));
        assertThrows(AccessDeniedException.class, () -> access.requireMember(ride.toString(), user::toString));
        member.setActive(true);
        assertEquals(member, access.requireMember(ride.toString(), user::toString));
    }
}
